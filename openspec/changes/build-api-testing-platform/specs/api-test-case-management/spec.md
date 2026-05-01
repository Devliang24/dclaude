## ADDED Requirements

### Requirement: Users can create and maintain API test cases
The system SHALL allow users to create, edit, duplicate, list, and delete API test cases. Each test case MUST include a name, HTTP method, request target, and structured request configuration. A test case MAY additionally define query parameters, headers, a request body, assertion rules, and extraction rules.

#### Scenario: Create a minimal API test case
- **WHEN** a user submits a new API test case with a name, method, and request target
- **THEN** the system stores the test case and returns a persistent identifier

#### Scenario: Update a detailed API test case
- **WHEN** a user updates query parameters, headers, body, assertions, or extraction rules on an existing API test case
- **THEN** the system persists the latest configuration and returns the updated test case definition

### Requirement: Users can review test case inventory
The system SHALL provide a list view of API test cases that includes the case name, method, request target, last update time, and default environment when configured.

#### Scenario: List existing test cases
- **WHEN** a user opens the API test case list
- **THEN** the system returns all stored API test cases with summary fields suitable for table display

#### Scenario: Duplicate a test case
- **WHEN** a user requests duplication of an existing API test case
- **THEN** the system creates a new test case with copied request, assertion, and extraction configuration and a distinct identifier
