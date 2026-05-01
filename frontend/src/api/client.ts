import type {
  ApiScenario,
  ApiScenarioPayload,
  ApiScenarioSummary,
  ApiTestCase,
  ApiTestCasePayload,
  ApiTestCaseSummary,
  Environment,
  EnvironmentPayload,
  DebugExecutionResult,
  Execution,
  ExecutionSummary,
  ScenarioExecution,
  ScenarioExecutionSummary,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8001/api';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`;
    try {
      const payload = await response.json();
      detail = payload.detail ?? detail;
    } catch {
      detail = await response.text();
    }
    throw new Error(detail);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

export const api = {
  listEnvironments: () => request<Environment[]>('/environments'),
  getEnvironment: (id: number) => request<Environment>(`/environments/${id}`),
  createEnvironment: (payload: EnvironmentPayload) =>
    request<Environment>('/environments', { method: 'POST', body: JSON.stringify(payload) }),
  updateEnvironment: (id: number, payload: EnvironmentPayload) =>
    request<Environment>(`/environments/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteEnvironment: (id: number) => request<void>(`/environments/${id}`, { method: 'DELETE' }),

  listCases: () => request<ApiTestCaseSummary[]>('/cases'),
  getCase: (id: number) => request<ApiTestCase>(`/cases/${id}`),
  createCase: (payload: ApiTestCasePayload) =>
    request<ApiTestCase>('/cases', { method: 'POST', body: JSON.stringify(payload) }),
  updateCase: (id: number, payload: ApiTestCasePayload) =>
    request<ApiTestCase>(`/cases/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  duplicateCase: (id: number) => request<ApiTestCase>(`/cases/${id}/duplicate`, { method: 'POST' }),
  deleteCase: (id: number) => request<void>(`/cases/${id}`, { method: 'DELETE' }),
  executeDebug: (payload: ApiTestCasePayload & { environment_id: number | null; execution_mode: 'server' | 'local' }) =>
    request<DebugExecutionResult>('/debug/execute', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  executeCase: (id: number, environment_id: number | null) =>
    request<Execution>(`/cases/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify({ environment_id }),
    }),

  listExecutions: () => request<ExecutionSummary[]>('/executions'),
  getExecution: (id: number) => request<Execution>(`/executions/${id}`),

  listScenarios: () => request<ApiScenarioSummary[]>('/scenarios'),
  getScenario: (id: number) => request<ApiScenario>(`/scenarios/${id}`),
  createScenario: (payload: ApiScenarioPayload) =>
    request<ApiScenario>('/scenarios', { method: 'POST', body: JSON.stringify(payload) }),
  updateScenario: (id: number, payload: ApiScenarioPayload) =>
    request<ApiScenario>(`/scenarios/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  duplicateScenario: (id: number) => request<ApiScenario>(`/scenarios/${id}/duplicate`, { method: 'POST' }),
  deleteScenario: (id: number) => request<void>(`/scenarios/${id}`, { method: 'DELETE' }),
  executeScenario: (id: number, environment_id: number | null) =>
    request<ScenarioExecution>(`/scenarios/${id}/execute`, {
      method: 'POST',
      body: JSON.stringify({ environment_id }),
    }),
  listScenarioExecutions: () => request<ScenarioExecutionSummary[]>('/scenario-executions'),
  getScenarioExecution: (id: number) => request<ScenarioExecution>(`/scenario-executions/${id}`),
};
