## ADDED Requirements

### Requirement: API testing top navigation uses workbench submenu labels
The system SHALL show API testing submenu labels that match the current workbench capabilities: "接口定义", "环境配置", and "测试报告".

#### Scenario: User opens API testing workbench
- **WHEN** a user opens any API testing page
- **THEN** the left menu shows "接口测试" and the top navigation shows "接口定义", "环境配置", and "测试报告"

### Requirement: API definition page uses module tree and table layout
The system SHALL present the API definition page with a left module tree and a main table area. The main area MUST include search, method filtering, refresh, create, execute, duplicate, edit, and delete interactions for saved API test cases.

#### Scenario: User filters API definitions
- **WHEN** a user enters a search term or selects an HTTP method filter
- **THEN** the API definition table updates to show matching API test cases

#### Scenario: User opens editor from table
- **WHEN** a user creates or edits an API test case from the table
- **THEN** the system opens a right-side drawer containing the API test case form

### Requirement: API editor uses request configuration tabs
The system SHALL organize API test case editing into tabs for base information, query parameters, headers, body, assertions, and extraction rules.

#### Scenario: User edits request details
- **WHEN** a user updates request parameters, headers, body, assertions, or extraction rules in the drawer
- **THEN** the system can save the updated API test case through the existing backend API

### Requirement: Execution results are shown outside the list layout
The system SHALL show API execution results in a separate detail drawer after a run completes.

#### Scenario: User executes a saved API test case
- **WHEN** a user selects an execution environment and runs a saved API test case
- **THEN** the system displays the execution response, assertion results, and extracted values without replacing the API definition table

### Requirement: Environment and report pages share workbench table conventions
The system SHALL use consistent toolbar, filtering, refresh, and table presentation conventions for environment configuration and execution report pages.

#### Scenario: User reviews execution report records
- **WHEN** a user opens the test report page
- **THEN** the system shows a searchable table of execution records and opens details in a drawer
