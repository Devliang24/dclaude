from __future__ import annotations

import os
from pathlib import Path

import pytest
import respx
from fastapi.testclient import TestClient
from httpx import Response

TEST_DATA_DIR = Path(__file__).resolve().parents[2] / "data-test"
TEST_DATA_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("DCLAUDE_DATA_DIR", str(TEST_DATA_DIR))
os.environ.setdefault("DCLAUDE_DATABASE_URL", f"sqlite:///{TEST_DATA_DIR / 'test.db'}")

from app.db import reset_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def clean_database() -> None:
    reset_db()


@pytest.fixture
def client() -> TestClient:
    with TestClient(app) as test_client:
        yield test_client


def test_environment_crud(client: TestClient) -> None:
    created = client.post(
        "/api/environments",
        json={
            "name": "QA",
            "base_url": "https://example.com",
            "variables": [{"key": "token", "value": "abc"}],
        },
    )
    assert created.status_code == 201
    payload = created.json()
    assert payload["name"] == "QA"
    assert payload["variables"][0]["key"] == "token"

    listed = client.get("/api/environments")
    assert listed.status_code == 200
    assert len(listed.json()) == 1


def test_case_crud_and_duplicate(client: TestClient) -> None:
    environment = client.post("/api/environments", json={"name": "DEV", "base_url": "https://example.com", "variables": []}).json()
    created = client.post(
        "/api/cases",
        json={
            "name": "Get user",
            "description": "Fetch user info",
            "method": "GET",
            "url": "/users/{{userId}}",
            "body_mode": "none",
            "body_text": None,
            "query_params": [{"key": "verbose", "value": "true", "enabled": True}],
            "headers": [{"key": "Authorization", "value": "Bearer {{token}}", "enabled": True}],
            "default_environment_id": environment["id"],
            "assertions": [
                {
                    "name": "Status is 200",
                    "type": "status_code",
                    "operator": "equals",
                    "expression": None,
                    "expected": "200",
                }
            ],
            "extractions": [],
        },
    )
    assert created.status_code == 201
    case_id = created.json()["id"]

    duplicated = client.post(f"/api/cases/{case_id}/duplicate")
    assert duplicated.status_code == 201
    assert duplicated.json()["name"].endswith("Copy")


@respx.mock
def test_case_execution_flow(client: TestClient) -> None:
    environment = client.post(
        "/api/environments",
        json={
            "name": "STAGING",
            "base_url": "https://service.example",
            "variables": [
                {"key": "userId", "value": "42"},
                {"key": "token", "value": "xyz"},
            ],
        },
    ).json()
    case = client.post(
        "/api/cases",
        json={
            "name": "User detail",
            "description": None,
            "method": "GET",
            "url": "/users/{{userId}}",
            "body_mode": "none",
            "body_text": None,
            "query_params": [],
            "headers": [{"key": "Authorization", "value": "Bearer {{token}}", "enabled": True}],
            "default_environment_id": environment["id"],
            "assertions": [
                {
                    "name": "Status is 200",
                    "type": "status_code",
                    "operator": "equals",
                    "expression": None,
                    "expected": "200",
                },
                {
                    "name": "Name matches",
                    "type": "jsonpath",
                    "operator": "equals",
                    "expression": "$.name",
                    "expected": "Alice",
                },
            ],
            "extractions": [
                {
                    "name": "Extract request id",
                    "source": "header",
                    "expression": "x-request-id",
                    "variable_name": "request_id",
                }
            ],
        },
    ).json()

    route = respx.get("https://service.example/users/42").mock(
        return_value=Response(
            200,
            json={"name": "Alice"},
            headers={"x-request-id": "req-1"},
        )
    )

    executed = client.post(f"/api/cases/{case['id']}/execute", json={"environment_id": None})
    assert route.called
    assert executed.status_code == 200

    payload = executed.json()
    assert payload["status"] == "passed"
    assert payload["response_status"] == 200
    assert payload["assertion_results"][0]["passed"] is True
    assert payload["extracted_values"]["request_id"] == "req-1"

    history = client.get("/api/executions")
    assert history.status_code == 200
    assert len(history.json()) == 1


@respx.mock
def test_debug_execution_does_not_create_history(client: TestClient) -> None:
    respx.get("https://debug.example/ping").mock(
        return_value=Response(
            200,
            json={"ok": True},
            headers={"x-debug": "yes"},
        )
    )

    executed = client.post(
        "/api/debug/execute",
        json={
            "name": "Debug ping",
            "description": None,
            "method": "GET",
            "url": "https://debug.example/ping",
            "body_mode": "none",
            "body_text": None,
            "query_params": [],
            "headers": [],
            "default_environment_id": None,
            "environment_id": None,
            "execution_mode": "server",
            "assertions": [
                {
                    "name": "Status is 200",
                    "type": "status_code",
                    "operator": "equals",
                    "expression": None,
                    "expected": "200",
                }
            ],
            "extractions": [
                {
                    "name": "Extract debug header",
                    "source": "header",
                    "expression": "x-debug",
                    "variable_name": "debug_flag",
                }
            ],
        },
    )

    assert executed.status_code == 200
    payload = executed.json()
    assert payload["status"] == "passed"
    assert payload["extracted_values"]["debug_flag"] == "yes"
    assert "Server execution started" in payload["console"][0]
    assert client.get("/api/executions").json() == []


def create_case(
    client: TestClient,
    *,
    name: str,
    url: str,
    environment_id: int,
    expected_status: str = "200",
) -> dict:
    return client.post(
        "/api/cases",
        json={
            "name": name,
            "description": None,
            "method": "GET",
            "url": url,
            "body_mode": "none",
            "body_text": None,
            "query_params": [],
            "headers": [],
            "default_environment_id": environment_id,
            "assertions": [
                {
                    "name": f"Status is {expected_status}",
                    "type": "status_code",
                    "operator": "equals",
                    "expression": None,
                    "expected": expected_status,
                }
            ],
            "extractions": [],
        },
    ).json()


def test_scenario_crud_and_duplicate(client: TestClient) -> None:
    environment = client.post(
        "/api/environments",
        json={"name": "AUTO", "base_url": "https://automation.example", "variables": []},
    ).json()
    case = create_case(client, name="Open workspace", url="/workspace", environment_id=environment["id"])

    created = client.post(
        "/api/scenarios",
        json={
            "name": "Smoke scenario",
            "description": "Critical path",
            "default_environment_id": environment["id"],
            "steps": [{"case_id": case["id"], "name": "Step 1", "enabled": True, "config": {}}],
        },
    )

    assert created.status_code == 201
    payload = created.json()
    assert payload["name"] == "Smoke scenario"
    assert payload["steps"][0]["case"]["name"] == "Open workspace"

    listed = client.get("/api/scenarios")
    assert listed.status_code == 200
    assert listed.json()[0]["step_count"] == 1

    duplicated = client.post(f"/api/scenarios/{payload['id']}/duplicate")
    assert duplicated.status_code == 201
    assert duplicated.json()["name"].endswith("Copy")


@respx.mock
def test_scenario_execution_creates_report_and_skips_disabled_steps(client: TestClient) -> None:
    environment = client.post(
        "/api/environments",
        json={"name": "AUTO", "base_url": "https://automation.example", "variables": []},
    ).json()
    first_case = create_case(client, name="First API", url="/first", environment_id=environment["id"])
    skipped_case = create_case(client, name="Skipped API", url="/skipped", environment_id=environment["id"])
    scenario = client.post(
        "/api/scenarios",
        json={
            "name": "Happy path",
            "description": None,
            "default_environment_id": environment["id"],
            "steps": [
                {"case_id": first_case["id"], "name": "Run first API", "enabled": True, "config": {}},
                {"case_id": skipped_case["id"], "name": "Skip second API", "enabled": False, "config": {}},
            ],
        },
    ).json()

    first_route = respx.get("https://automation.example/first").mock(return_value=Response(200, json={"ok": True}))
    skipped_route = respx.get("https://automation.example/skipped").mock(return_value=Response(200, json={"ok": True}))

    executed = client.post(f"/api/scenarios/{scenario['id']}/execute", json={"environment_id": None})
    assert first_route.called
    assert not skipped_route.called
    assert executed.status_code == 200

    payload = executed.json()
    assert payload["status"] == "passed"
    assert payload["total_steps"] == 2
    assert payload["passed_steps"] == 1
    assert payload["skipped_steps"] == 1
    assert payload["step_results"][0]["status"] == "passed"
    assert payload["step_results"][1]["status"] == "skipped"

    reports = client.get("/api/scenario-executions")
    assert reports.status_code == 200
    assert reports.json()[0]["scenario_name"] == "Happy path"

    report_detail = client.get(f"/api/scenario-executions/{payload['id']}")
    assert report_detail.status_code == 200
    assert report_detail.json()["step_results"][0]["response_status"] == 200


@respx.mock
def test_scenario_execution_marks_failed_step(client: TestClient) -> None:
    environment = client.post(
        "/api/environments",
        json={"name": "FAIL", "base_url": "https://failure.example", "variables": []},
    ).json()
    case = create_case(client, name="Failing API", url="/failure", environment_id=environment["id"])
    scenario = client.post(
        "/api/scenarios",
        json={
            "name": "Failure scenario",
            "description": None,
            "default_environment_id": environment["id"],
            "steps": [{"case_id": case["id"], "name": "Failing step", "enabled": True, "config": {}}],
        },
    ).json()

    respx.get("https://failure.example/failure").mock(return_value=Response(500, json={"ok": False}))

    executed = client.post(f"/api/scenarios/{scenario['id']}/execute", json={"environment_id": None})
    assert executed.status_code == 200

    payload = executed.json()
    assert payload["status"] == "failed"
    assert payload["failed_steps"] == 1
    assert payload["step_results"][0]["assertion_results"][0]["passed"] is False
