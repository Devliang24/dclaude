from __future__ import annotations

from datetime import datetime
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class KeyValueItem(BaseModel):
    key: str = ""
    value: str = ""
    enabled: bool = True


class EnvironmentVariableWrite(BaseModel):
    key: str
    value: str = ""


class EnvironmentVariableRead(ORMModel):
    id: int
    key: str
    value: str


class EnvironmentBase(BaseModel):
    name: str
    base_url: Optional[str] = None
    variables: list[EnvironmentVariableWrite] = Field(default_factory=list)


class EnvironmentCreate(EnvironmentBase):
    pass


class EnvironmentUpdate(EnvironmentBase):
    pass


class EnvironmentRead(ORMModel):
    id: int
    name: str
    base_url: Optional[str] = None
    variables: list[EnvironmentVariableRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class EnvironmentRef(ORMModel):
    id: int
    name: str
    base_url: Optional[str] = None


BodyMode = Literal["none", "json", "raw"]
AssertionType = Literal["status_code", "body_contains", "header", "jsonpath"]
AssertionOperator = Literal["equals", "contains"]
ExtractionSource = Literal["header", "jsonpath"]


class AssertionRuleWrite(BaseModel):
    name: str
    type: AssertionType
    operator: AssertionOperator
    expression: Optional[str] = None
    expected: str


class AssertionRuleRead(ORMModel):
    id: int
    order_index: int
    name: str
    type: AssertionType
    operator: AssertionOperator
    expression: Optional[str] = None
    expected: str


class ExtractionRuleWrite(BaseModel):
    name: str
    source: ExtractionSource
    expression: str
    variable_name: str


class ExtractionRuleRead(ORMModel):
    id: int
    order_index: int
    name: str
    source: ExtractionSource
    expression: str
    variable_name: str


class ApiTestCaseBase(BaseModel):
    name: str
    description: Optional[str] = None
    method: str
    url: str
    body_mode: BodyMode = "none"
    body_text: Optional[str] = None
    query_params: list[KeyValueItem] = Field(default_factory=list)
    headers: list[KeyValueItem] = Field(default_factory=list)
    default_environment_id: Optional[int] = None
    assertions: list[AssertionRuleWrite] = Field(default_factory=list)
    extractions: list[ExtractionRuleWrite] = Field(default_factory=list)


class ApiTestCaseCreate(ApiTestCaseBase):
    pass


class ApiTestCaseUpdate(ApiTestCaseBase):
    pass


class ApiTestCaseRead(ORMModel):
    id: int
    name: str
    description: Optional[str] = None
    method: str
    url: str
    body_mode: BodyMode
    body_text: Optional[str] = None
    query_params: list[dict[str, Any]] = Field(default_factory=list)
    headers: list[dict[str, Any]] = Field(default_factory=list)
    default_environment_id: Optional[int] = None
    default_environment: Optional[EnvironmentRef] = None
    assertions: list[AssertionRuleRead] = Field(default_factory=list)
    extractions: list[ExtractionRuleRead] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


class ApiTestCaseSummary(ORMModel):
    id: int
    name: str
    method: str
    url: str
    default_environment: Optional[EnvironmentRef] = None
    created_at: datetime
    updated_at: datetime


class CaseRef(ORMModel):
    id: int
    name: str
    method: str
    url: str


class ExecutionTrigger(BaseModel):
    environment_id: Optional[int] = None


class AssertionResult(BaseModel):
    name: str
    type: AssertionType
    operator: AssertionOperator
    expression: Optional[str] = None
    expected: str
    actual: Optional[str] = None
    passed: bool
    message: str


class ExecutionRead(ORMModel):
    id: int
    status: str
    duration_ms: Optional[int] = None
    request_snapshot: dict[str, Any]
    response_status: Optional[int] = None
    response_headers: dict[str, Any] = Field(default_factory=dict)
    response_body: Optional[str] = None
    response_content_type: Optional[str] = None
    assertion_results: list[AssertionResult] = Field(default_factory=list)
    extracted_values: dict[str, Any] = Field(default_factory=dict)
    error_message: Optional[str] = None
    created_at: datetime
    case: CaseRef
    environment: Optional[EnvironmentRef] = None


class ExecutionSummary(ORMModel):
    id: int
    status: str
    duration_ms: Optional[int] = None
    response_status: Optional[int] = None
    assertion_results: list[AssertionResult] = Field(default_factory=list)
    created_at: datetime
    case: CaseRef
    environment: Optional[EnvironmentRef] = None


class ScenarioStepWrite(BaseModel):
    case_id: int
    name: str = ""
    enabled: bool = True
    config: dict[str, Any] = Field(default_factory=dict)


class ScenarioStepRead(ORMModel):
    id: int
    case_id: Optional[int] = None
    order_index: int
    name: str
    enabled: bool
    source_type: str
    config: dict[str, Any] = Field(default_factory=dict)
    case: Optional[CaseRef] = None


class ApiScenarioBase(BaseModel):
    name: str
    description: Optional[str] = None
    default_environment_id: Optional[int] = None
    steps: list[ScenarioStepWrite] = Field(default_factory=list)


class ApiScenarioCreate(ApiScenarioBase):
    pass


class ApiScenarioUpdate(ApiScenarioBase):
    pass


class ApiScenarioRead(ORMModel):
    id: int
    name: str
    description: Optional[str] = None
    default_environment_id: Optional[int] = None
    default_environment: Optional[EnvironmentRef] = None
    steps: list[ScenarioStepRead] = Field(default_factory=list)
    last_run_status: Optional[str] = None
    last_run_at: Optional[datetime] = None
    last_duration_ms: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class ApiScenarioSummary(ORMModel):
    id: int
    name: str
    description: Optional[str] = None
    default_environment: Optional[EnvironmentRef] = None
    step_count: int
    last_run_status: Optional[str] = None
    last_run_at: Optional[datetime] = None
    last_duration_ms: Optional[int] = None
    created_at: datetime
    updated_at: datetime


class ScenarioRef(ORMModel):
    id: int
    name: str


class ScenarioStepResult(BaseModel):
    step_id: Optional[int] = None
    step_name: str
    order_index: int
    status: Literal["passed", "failed", "error", "skipped"]
    case: Optional[CaseRef] = None
    execution_id: Optional[int] = None
    duration_ms: Optional[int] = None
    response_status: Optional[int] = None
    assertion_results: list[AssertionResult] = Field(default_factory=list)
    extracted_values: dict[str, Any] = Field(default_factory=dict)
    error_message: Optional[str] = None


class ScenarioExecutionSummary(ORMModel):
    id: int
    scenario_id: Optional[int] = None
    scenario_name: str
    status: Literal["passed", "failed", "error"]
    duration_ms: Optional[int] = None
    total_steps: int
    passed_steps: int
    failed_steps: int
    error_steps: int
    skipped_steps: int
    created_at: datetime
    scenario: Optional[ScenarioRef] = None
    environment: Optional[EnvironmentRef] = None


class ScenarioExecutionRead(ScenarioExecutionSummary):
    step_results: list[ScenarioStepResult] = Field(default_factory=list)


class DebugExecutionRequest(ApiTestCaseBase):
    environment_id: Optional[int] = None
    execution_mode: Literal["server", "local"] = "server"


class DebugExecutionResult(BaseModel):
    status: str
    duration_ms: Optional[int] = None
    request_snapshot: dict[str, Any]
    response_status: Optional[int] = None
    response_headers: dict[str, Any] = Field(default_factory=dict)
    response_body: Optional[str] = None
    response_content_type: Optional[str] = None
    assertion_results: list[AssertionResult] = Field(default_factory=list)
    extracted_values: dict[str, Any] = Field(default_factory=dict)
    error_message: Optional[str] = None
    console: list[str] = Field(default_factory=list)
