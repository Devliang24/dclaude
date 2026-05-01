## ADDED Requirements

### Requirement: Users can execute an API test case against an environment
The system SHALL resolve environment variables before sending a request, execute the HTTP call defined by the test case, and store the resulting execution record.

#### Scenario: Execute a test case successfully
- **WHEN** a user runs a saved API test case against an available environment
- **THEN** the system sends the resolved HTTP request and stores the request snapshot, response status, response headers, response body, and execution timestamp

#### Scenario: Execute a test case without an environment override
- **WHEN** a user runs a saved API test case that has a default environment and does not choose another environment
- **THEN** the system uses the default environment configuration for variable resolution and URL assembly

### Requirement: The system evaluates configured assertion rules
The system SHALL evaluate every configured assertion rule for an execution and SHALL mark each rule as passed or failed with a human-readable result message.

#### Scenario: All assertions pass
- **WHEN** the response satisfies every configured assertion rule
- **THEN** the system marks the execution as passed and stores each assertion result as passed

#### Scenario: One or more assertions fail
- **WHEN** the response does not satisfy one or more configured assertion rules
- **THEN** the system marks the execution as failed and stores the failing rule results with failure messages

### Requirement: The system records extracted values from an execution
The system SHALL evaluate each configured extraction rule after a response is received and SHALL store extracted key-value pairs in the execution result.

#### Scenario: Extract values from a JSON response
- **WHEN** an extraction rule targets a JSONPath expression that resolves in the response body
- **THEN** the system stores the extracted value under the configured variable name in the execution record

#### Scenario: Extract values from response headers
- **WHEN** an extraction rule targets a response header that exists in the response
- **THEN** the system stores the extracted header value under the configured variable name in the execution record

### Requirement: Users can review execution history
The system SHALL provide execution history for API test cases, including status, environment, duration, request target, and assertion summary.

#### Scenario: View execution history
- **WHEN** a user opens execution history
- **THEN** the system returns stored execution records ordered by most recent execution first

#### Scenario: View execution details
- **WHEN** a user requests a specific execution record
- **THEN** the system returns the full stored request snapshot, response payload, assertion results, and extracted values
