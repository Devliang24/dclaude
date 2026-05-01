export interface KeyValueItem {
  key: string;
  value: string;
  enabled: boolean;
}

export interface EnvironmentVariable {
  id?: number;
  key: string;
  value: string;
}

export interface Environment {
  id: number;
  name: string;
  base_url: string | null;
  variables: EnvironmentVariable[];
  created_at: string;
  updated_at: string;
}

export interface EnvironmentPayload {
  name: string;
  base_url: string | null;
  variables: EnvironmentVariable[];
}

export type BodyMode = 'none' | 'json' | 'raw';
export type AssertionType = 'status_code' | 'body_contains' | 'header' | 'jsonpath';
export type AssertionOperator = 'equals' | 'contains';
export type ExtractionSource = 'header' | 'jsonpath';

export interface AssertionRule {
  id?: number;
  order_index?: number;
  name: string;
  type: AssertionType;
  operator: AssertionOperator;
  expression: string | null;
  expected: string;
}

export interface ExtractionRule {
  id?: number;
  order_index?: number;
  name: string;
  source: ExtractionSource;
  expression: string;
  variable_name: string;
}

export interface EnvironmentRef {
  id: number;
  name: string;
  base_url: string | null;
}

export interface ApiTestCase {
  id: number;
  name: string;
  description: string | null;
  method: string;
  url: string;
  body_mode: BodyMode;
  body_text: string | null;
  query_params: KeyValueItem[];
  headers: KeyValueItem[];
  default_environment_id: number | null;
  default_environment: EnvironmentRef | null;
  assertions: AssertionRule[];
  extractions: ExtractionRule[];
  created_at: string;
  updated_at: string;
}

export interface ApiTestCaseSummary {
  id: number;
  name: string;
  method: string;
  url: string;
  default_environment: EnvironmentRef | null;
  created_at: string;
  updated_at: string;
}

export interface ApiTestCasePayload {
  name: string;
  description: string | null;
  method: string;
  url: string;
  body_mode: BodyMode;
  body_text: string | null;
  query_params: KeyValueItem[];
  headers: KeyValueItem[];
  default_environment_id: number | null;
  assertions: AssertionRule[];
  extractions: ExtractionRule[];
}

export interface DebugDraft extends ApiTestCasePayload {
  id: string;
  protocol: 'http' | 'https';
  environment_id: number | null;
  execution_mode: 'server' | 'local';
  updated_at: string;
}

export interface CaseRef {
  id: number;
  name: string;
  method: string;
  url: string;
}

export interface AssertionResult {
  name: string;
  type: AssertionType;
  operator: AssertionOperator;
  expression: string | null;
  expected: string;
  actual: string | null;
  passed: boolean;
  message: string;
}

export interface Execution {
  id: number;
  status: 'passed' | 'failed' | 'error';
  duration_ms: number | null;
  request_snapshot: Record<string, unknown>;
  response_status: number | null;
  response_headers: Record<string, string>;
  response_body: string | null;
  response_content_type: string | null;
  assertion_results: AssertionResult[];
  extracted_values: Record<string, unknown>;
  error_message: string | null;
  created_at: string;
  case: CaseRef;
  environment: EnvironmentRef | null;
}

export interface ExecutionSummary {
  id: number;
  status: 'passed' | 'failed' | 'error';
  duration_ms: number | null;
  response_status: number | null;
  assertion_results: AssertionResult[];
  created_at: string;
  case: CaseRef;
  environment: EnvironmentRef | null;
}

export interface ScenarioStepPayload {
  case_id: number;
  name: string;
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface ScenarioStep {
  id: number;
  case_id: number | null;
  order_index: number;
  name: string;
  enabled: boolean;
  source_type: string;
  config: Record<string, unknown>;
  case: CaseRef | null;
}

export interface ApiScenarioPayload {
  name: string;
  description: string | null;
  default_environment_id: number | null;
  steps: ScenarioStepPayload[];
}

export interface ApiScenario {
  id: number;
  name: string;
  description: string | null;
  default_environment_id: number | null;
  default_environment: EnvironmentRef | null;
  steps: ScenarioStep[];
  last_run_status: 'passed' | 'failed' | 'error' | null;
  last_run_at: string | null;
  last_duration_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface ApiScenarioSummary {
  id: number;
  name: string;
  description: string | null;
  default_environment: EnvironmentRef | null;
  step_count: number;
  last_run_status: 'passed' | 'failed' | 'error' | null;
  last_run_at: string | null;
  last_duration_ms: number | null;
  created_at: string;
  updated_at: string;
}

export interface ScenarioRef {
  id: number;
  name: string;
}

export interface ScenarioStepResult {
  step_id: number | null;
  step_name: string;
  order_index: number;
  status: 'passed' | 'failed' | 'error' | 'skipped';
  case: CaseRef | null;
  execution_id: number | null;
  duration_ms: number | null;
  response_status: number | null;
  assertion_results: AssertionResult[];
  extracted_values: Record<string, unknown>;
  error_message: string | null;
}

export interface ScenarioExecutionSummary {
  id: number;
  scenario_id: number | null;
  scenario_name: string;
  status: 'passed' | 'failed' | 'error';
  duration_ms: number | null;
  total_steps: number;
  passed_steps: number;
  failed_steps: number;
  error_steps: number;
  skipped_steps: number;
  created_at: string;
  scenario: ScenarioRef | null;
  environment: EnvironmentRef | null;
}

export interface ScenarioExecution extends ScenarioExecutionSummary {
  step_results: ScenarioStepResult[];
}

export interface DebugExecutionResult {
  status: 'passed' | 'failed' | 'error';
  duration_ms: number | null;
  request_snapshot: Record<string, unknown>;
  response_status: number | null;
  response_headers: Record<string, string>;
  response_body: string | null;
  response_content_type: string | null;
  assertion_results: AssertionResult[];
  extracted_values: Record<string, unknown>;
  error_message: string | null;
  console: string[];
}
