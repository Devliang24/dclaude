## ADDED Requirements

### Requirement: Unified report navigation
The system SHALL provide a test report page that separates API case reports and API scenario reports while retaining a shared search and status-filter workflow.

#### Scenario: Switch report type
- **WHEN** a user selects "用例报告" or "场景报告"
- **THEN** the system displays the matching report list without navigating away from the report page

### Requirement: Case report detail
The system SHALL keep existing API case execution report detail including request snapshot, response, assertions, extracted values, and error information.

#### Scenario: Open case report detail
- **WHEN** a user clicks a case report row
- **THEN** the system opens a detail drawer with the saved request and response information

### Requirement: Scenario report list and detail
The system SHALL show scenario execution reports with scenario name, environment, status, step statistics, duration, execution time, and detail preview.

#### Scenario: Open scenario report detail
- **WHEN** a user clicks a scenario report row
- **THEN** the system opens a detail drawer with scenario summary and ordered step results

#### Scenario: Open scenario step response
- **WHEN** a user clicks a step in a scenario report detail
- **THEN** the system shows the step execution response, assertions, extracted variables, and error message when available

### Requirement: Report actions
The system SHALL expose report actions that mirror MeterSphere report workflows while respecting currently implemented backend capabilities.

#### Scenario: Refresh report list
- **WHEN** a user clicks refresh
- **THEN** the system reloads the active report list

#### Scenario: Unsupported share or export action
- **WHEN** a user clicks share or export
- **THEN** the system displays a clear message that the action is reserved for a later backend capability
