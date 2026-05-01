## ADDED Requirements

### Requirement: Users can open the API debug workbench
The system SHALL provide an "接口调试" submenu under the API testing module. The debug workbench MUST include a request draft list, request editor, execution controls, and response detail area.

#### Scenario: Open debug workbench
- **WHEN** a user clicks "接口调试"
- **THEN** the system opens the API debug workbench with a selected request draft and request editor

### Requirement: Users can manage debug request drafts
The system SHALL allow users to create, search, rename, collapse, and delete debug request drafts without saving them as formal API definitions.

#### Scenario: Create a new debug request
- **WHEN** a user clicks "新建" or the plus action in the debug workbench
- **THEN** the system creates a new editable debug request draft

#### Scenario: Search debug requests
- **WHEN** a user enters a search term in the debug request list
- **THEN** the system filters drafts by request name, method, or URL

### Requirement: Users can import common cURL requests
The system SHALL allow users to paste a common cURL command and import method, URL, headers, and body into a debug request draft.

#### Scenario: Import cURL request
- **WHEN** a user submits a valid cURL command containing a URL
- **THEN** the system populates the selected debug request draft with parsed request details

### Requirement: Users can execute debug requests
The system SHALL execute debug requests through the backend service execution path and return response body, response headers, actual request, assertion results, extraction values, and console messages. Debug execution MUST NOT create a formal execution history record.

#### Scenario: Execute through server mode
- **WHEN** a user selects server execution and clicks execute
- **THEN** the system sends the debug request to the backend and displays the execution result

#### Scenario: Local execution unavailable
- **WHEN** a user views the execution mode selector
- **THEN** local execution is visible but disabled until task-runner support is implemented

### Requirement: Users can save a debug request as API definition
The system SHALL allow a user to save the current debug request draft as a formal API test case.

#### Scenario: Save debug request
- **WHEN** a user clicks save and provides a request name
- **THEN** the system creates a formal API definition using the current debug request configuration
