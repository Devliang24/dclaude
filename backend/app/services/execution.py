from __future__ import annotations

import json
import re
from time import perf_counter
from typing import Any
from urllib.parse import urljoin

import httpx
from jsonpath_ng.ext import parse
from sqlalchemy.orm import Session

from .. import models, schemas

PLACEHOLDER_PATTERN = re.compile(r"\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}")


def resolve_value(raw: str | None, variables: dict[str, str]) -> tuple[str | None, list[str]]:
    if raw is None:
        return None, []

    missing: list[str] = []

    def replace(match: re.Match[str]) -> str:
        key = match.group(1)
        if key in variables:
            return variables[key]
        missing.append(key)
        return match.group(0)

    return PLACEHOLDER_PATTERN.sub(replace, raw), missing


def build_variable_context(environment: models.Environment | None) -> dict[str, str]:
    if environment is None:
        return {}

    context = {item.key: item.value for item in environment.variables}
    if environment.base_url:
        context.setdefault("baseUrl", environment.base_url)
        context.setdefault("base_url", environment.base_url)
    return context


def normalize_url(base_url: str | None, target: str) -> str:
    if target.startswith(("http://", "https://")):
        return target
    if base_url:
        return urljoin(base_url.rstrip("/") + "/", target.lstrip("/"))
    raise ValueError("Request URL must be absolute or a base URL must be provided by the environment.")


def serialize_json_value(value: Any) -> str:
    if value is None:
        return "null"
    if isinstance(value, (str, int, float, bool)):
        return str(value)
    return json.dumps(value, ensure_ascii=False)


def pick_jsonpath_value(expression: str, payload: Any) -> Any:
    matches = [match.value for match in parse(expression).find(payload)]
    if not matches:
        return None
    if len(matches) == 1:
        return matches[0]
    return matches


def evaluate_assertions(
    response: httpx.Response,
    rules: list[models.AssertionRule],
) -> list[dict[str, Any]]:
    try:
        response_json = response.json()
    except ValueError:
        response_json = None

    results: list[dict[str, Any]] = []

    for rule in rules:
        actual: Any = None
        passed = False
        message = ""

        if rule.type == "status_code":
            actual = response.status_code
            passed = str(response.status_code) == rule.expected
            message = f"Expected status {rule.expected}, got {response.status_code}."
        elif rule.type == "body_contains":
            actual = response.text
            passed = rule.expected in response.text
            message = f"Expected response body to contain {rule.expected!r}."
        elif rule.type == "header":
            header_name = rule.expression or ""
            actual = response.headers.get(header_name)
            if rule.operator == "contains":
                passed = actual is not None and rule.expected in actual
            else:
                passed = actual == rule.expected
            message = f"Expected header {header_name!r} {rule.operator} {rule.expected!r}."
        elif rule.type == "jsonpath":
            actual = pick_jsonpath_value(rule.expression or "$", response_json) if response_json is not None else None
            actual_text = serialize_json_value(actual) if actual is not None else None
            if rule.operator == "contains":
                passed = actual_text is not None and rule.expected in actual_text
            else:
                passed = actual_text == rule.expected
            message = f"Expected JSONPath {rule.expression!r} {rule.operator} {rule.expected!r}."

        results.append(
            {
                "name": rule.name,
                "type": rule.type,
                "operator": rule.operator,
                "expression": rule.expression,
                "expected": rule.expected,
                "actual": serialize_json_value(actual) if actual is not None else None,
                "passed": passed,
                "message": message if passed else f"{message} Actual value: {serialize_json_value(actual)}.",
            }
        )

    return results


def evaluate_extractions(
    response: httpx.Response,
    rules: list[models.ExtractionRule],
) -> dict[str, Any]:
    try:
        response_json = response.json()
    except ValueError:
        response_json = None

    extracted: dict[str, Any] = {}
    for rule in rules:
        value: Any = None
        if rule.source == "header":
            value = response.headers.get(rule.expression)
        elif rule.source == "jsonpath" and response_json is not None:
            value = pick_jsonpath_value(rule.expression, response_json)
        if value is not None:
            extracted[rule.variable_name] = value
    return extracted


async def execute_case(
    session: Session,
    case: models.ApiTestCase,
    environment: models.Environment | None,
) -> models.Execution:
    variables = build_variable_context(environment)
    request_snapshot: dict[str, Any] = {
        "method": case.method,
        "url": case.url,
        "query_params": case.query_params,
        "headers": case.headers,
        "body_mode": case.body_mode,
        "body_text": case.body_text,
        "environment": environment.name if environment else None,
    }

    try:
        resolved_target, missing_url = resolve_value(case.url, variables)
        resolved_body, missing_body = resolve_value(case.body_text, variables)

        prepared_headers: dict[str, str] = {}
        prepared_query: dict[str, str] = {}
        missing_names = set(missing_url + missing_body)

        for item in case.headers:
            if not item.get("enabled", True) or not item.get("key"):
                continue
            key, key_missing = resolve_value(item.get("key"), variables)
            value, value_missing = resolve_value(item.get("value"), variables)
            missing_names.update(key_missing)
            missing_names.update(value_missing)
            if key:
                prepared_headers[key] = value or ""

        for item in case.query_params:
            if not item.get("enabled", True) or not item.get("key"):
                continue
            key, key_missing = resolve_value(item.get("key"), variables)
            value, value_missing = resolve_value(item.get("value"), variables)
            missing_names.update(key_missing)
            missing_names.update(value_missing)
            if key:
                prepared_query[key] = value or ""

        if missing_names:
            raise ValueError(f"Missing environment variables: {', '.join(sorted(missing_names))}")

        final_url = normalize_url(environment.base_url if environment else None, resolved_target or "")
        request_snapshot.update(
            {
                "resolved_url": final_url,
                "resolved_headers": prepared_headers,
                "resolved_query_params": prepared_query,
                "resolved_body_text": resolved_body,
            }
        )

        request_kwargs: dict[str, Any] = {
            "method": case.method.upper(),
            "url": final_url,
            "headers": prepared_headers,
            "params": prepared_query,
        }
        if case.body_mode == "json" and resolved_body:
            request_kwargs["json"] = json.loads(resolved_body)
        elif case.body_mode == "raw" and resolved_body is not None:
            request_kwargs["content"] = resolved_body

        started_at = perf_counter()
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
            response = await client.request(**request_kwargs)
        duration_ms = int((perf_counter() - started_at) * 1000)

        assertion_results = evaluate_assertions(response, case.assertions)
        extracted_values = evaluate_extractions(response, case.extractions)
        status = "passed" if all(result["passed"] for result in assertion_results) else "failed"
        if not assertion_results and response.is_success:
            status = "passed"
        elif not assertion_results and not response.is_success:
            status = "failed"

        execution = models.Execution(
            case_id=case.id,
            environment_id=environment.id if environment else None,
            status=status,
            duration_ms=duration_ms,
            request_snapshot=request_snapshot,
            response_status=response.status_code,
            response_headers=dict(response.headers),
            response_body=response.text,
            response_content_type=response.headers.get("content-type"),
            assertion_results=assertion_results,
            extracted_values=extracted_values,
        )
    except Exception as exc:  # noqa: BLE001
        execution = models.Execution(
            case_id=case.id,
            environment_id=environment.id if environment else None,
            status="error",
            duration_ms=None,
            request_snapshot=request_snapshot,
            response_status=None,
            response_headers={},
            response_body=None,
            response_content_type=None,
            assertion_results=[],
            extracted_values={},
            error_message=str(exc),
        )

    session.add(execution)
    session.commit()
    session.refresh(execution)
    return execution


async def execute_scenario(
    session: Session,
    scenario: models.ApiScenario,
    environment: models.Environment | None,
) -> models.ScenarioExecution:
    started_at = perf_counter()
    step_results: list[dict[str, Any]] = []

    for step in scenario.steps:
        case_ref = (
            {
                "id": step.case.id,
                "name": step.case.name,
                "method": step.case.method,
                "url": step.case.url,
            }
            if step.case
            else None
        )
        result: dict[str, Any] = {
            "step_id": step.id,
            "step_name": step.name,
            "order_index": step.order_index,
            "case": case_ref,
            "execution_id": None,
            "duration_ms": None,
            "response_status": None,
            "assertion_results": [],
            "extracted_values": {},
            "error_message": None,
        }

        if not step.enabled:
            result["status"] = "skipped"
            step_results.append(result)
            continue

        if step.case is None:
            result["status"] = "error"
            result["error_message"] = "Referenced API definition has been deleted."
            step_results.append(result)
            continue

        step_environment = environment or step.case.default_environment
        execution = await execute_case(session, step.case, step_environment)
        result.update(
            {
                "status": execution.status,
                "execution_id": execution.id,
                "duration_ms": execution.duration_ms,
                "response_status": execution.response_status,
                "assertion_results": execution.assertion_results,
                "extracted_values": execution.extracted_values,
                "error_message": execution.error_message,
            }
        )
        step_results.append(result)

    duration_ms = int((perf_counter() - started_at) * 1000)
    passed_steps = sum(1 for item in step_results if item["status"] == "passed")
    failed_steps = sum(1 for item in step_results if item["status"] == "failed")
    error_steps = sum(1 for item in step_results if item["status"] == "error")
    skipped_steps = sum(1 for item in step_results if item["status"] == "skipped")

    if error_steps:
        status = "error"
    elif failed_steps:
        status = "failed"
    else:
        status = "passed"

    scenario.last_run_status = status
    scenario.last_run_at = models.utc_now()
    scenario.last_duration_ms = duration_ms

    report = models.ScenarioExecution(
        scenario_id=scenario.id,
        scenario_name=scenario.name,
        environment_id=environment.id if environment else None,
        status=status,
        duration_ms=duration_ms,
        total_steps=len(step_results),
        passed_steps=passed_steps,
        failed_steps=failed_steps,
        error_steps=error_steps,
        skipped_steps=skipped_steps,
        step_results=step_results,
    )
    session.add(report)
    session.commit()
    session.refresh(report)
    return report


async def execute_debug_request(
    payload: schemas.DebugExecutionRequest,
    environment: models.Environment | None,
) -> dict[str, Any]:
    variables = build_variable_context(environment)
    headers = [item.model_dump() for item in payload.headers]
    query_params = [item.model_dump() for item in payload.query_params]
    request_snapshot: dict[str, Any] = {
        "method": payload.method,
        "url": payload.url,
        "query_params": query_params,
        "headers": headers,
        "body_mode": payload.body_mode,
        "body_text": payload.body_text,
        "environment": environment.name if environment else None,
        "execution_mode": payload.execution_mode,
    }
    console: list[str] = []

    if payload.execution_mode != "server":
        return {
            "status": "error",
            "duration_ms": None,
            "request_snapshot": request_snapshot,
            "response_status": None,
            "response_headers": {},
            "response_body": None,
            "response_content_type": None,
            "assertion_results": [],
            "extracted_values": {},
            "error_message": "Local execution is not available until task-runner support is implemented.",
            "console": ["Local execution mode is not available."],
        }

    try:
        resolved_target, missing_url = resolve_value(payload.url, variables)
        resolved_body, missing_body = resolve_value(payload.body_text, variables)

        prepared_headers: dict[str, str] = {}
        prepared_query: dict[str, str] = {}
        missing_names = set(missing_url + missing_body)

        for item in headers:
            if not item.get("enabled", True) or not item.get("key"):
                continue
            key, key_missing = resolve_value(item.get("key"), variables)
            value, value_missing = resolve_value(item.get("value"), variables)
            missing_names.update(key_missing)
            missing_names.update(value_missing)
            if key:
                prepared_headers[key] = value or ""

        for item in query_params:
            if not item.get("enabled", True) or not item.get("key"):
                continue
            key, key_missing = resolve_value(item.get("key"), variables)
            value, value_missing = resolve_value(item.get("value"), variables)
            missing_names.update(key_missing)
            missing_names.update(value_missing)
            if key:
                prepared_query[key] = value or ""

        if missing_names:
            raise ValueError(f"Missing environment variables: {', '.join(sorted(missing_names))}")

        final_url = normalize_url(environment.base_url if environment else None, resolved_target or "")
        request_snapshot.update(
            {
                "resolved_url": final_url,
                "resolved_headers": prepared_headers,
                "resolved_query_params": prepared_query,
                "resolved_body_text": resolved_body,
            }
        )

        request_kwargs: dict[str, Any] = {
            "method": payload.method.upper(),
            "url": final_url,
            "headers": prepared_headers,
            "params": prepared_query,
        }
        if payload.body_mode == "json" and resolved_body:
            request_kwargs["json"] = json.loads(resolved_body)
        elif payload.body_mode == "raw" and resolved_body is not None:
            request_kwargs["content"] = resolved_body

        console.append(f"Server execution started: {payload.method.upper()} {final_url}")
        started_at = perf_counter()
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
            response = await client.request(**request_kwargs)
        duration_ms = int((perf_counter() - started_at) * 1000)
        console.append(f"Response received: HTTP {response.status_code} in {duration_ms} ms")

        assertion_results = evaluate_assertions(response, payload.assertions)
        extracted_values = evaluate_extractions(response, payload.extractions)
        status = "passed" if all(result["passed"] for result in assertion_results) else "failed"
        if not assertion_results and response.is_success:
            status = "passed"
        elif not assertion_results and not response.is_success:
            status = "failed"

        return {
            "status": status,
            "duration_ms": duration_ms,
            "request_snapshot": request_snapshot,
            "response_status": response.status_code,
            "response_headers": dict(response.headers),
            "response_body": response.text,
            "response_content_type": response.headers.get("content-type"),
            "assertion_results": assertion_results,
            "extracted_values": extracted_values,
            "error_message": None,
            "console": console,
        }
    except Exception as exc:  # noqa: BLE001
        console.append(f"Execution failed: {exc}")
        return {
            "status": "error",
            "duration_ms": None,
            "request_snapshot": request_snapshot,
            "response_status": None,
            "response_headers": {},
            "response_body": None,
            "response_content_type": None,
            "assertion_results": [],
            "extracted_values": {},
            "error_message": str(exc),
            "console": console,
        }
