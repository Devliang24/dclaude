## ADDED Requirements

### Requirement: Scenario management API
The system SHALL provide API automation scenario resources with a name, optional description, optional default environment, ordered steps, timestamps, and run statistics.

#### Scenario: Create a scenario
- **WHEN** a user submits a valid scenario payload with at least one step
- **THEN** the system persists the scenario and returns the created scenario with ordered steps

#### Scenario: List scenarios
- **WHEN** a user opens the API automation page
- **THEN** the system returns scenarios ordered by latest update and includes step count and last run status

### Requirement: Scenario step management
The system SHALL allow a scenario to manage ordered API steps that reference existing interface definitions and can be enabled or disabled.

#### Scenario: Disable a scenario step
- **WHEN** a scenario step is saved as disabled
- **THEN** the scenario execution skips that step and reports it as skipped

#### Scenario: Reorder scenario steps
- **WHEN** a scenario is saved with steps in a new order
- **THEN** subsequent reads and executions use the submitted order

### Requirement: Scenario duplication and deletion
The system SHALL support duplicating and deleting API automation scenarios.

#### Scenario: Duplicate a scenario
- **WHEN** a user duplicates a scenario
- **THEN** the system creates a new scenario with copied metadata and copied ordered steps

#### Scenario: Delete a scenario
- **WHEN** a user deletes a scenario
- **THEN** the system removes the scenario and its steps without removing referenced interface definitions

### Requirement: Server-side scenario execution
The system SHALL execute enabled scenario steps sequentially on the server and persist a scenario execution report.

#### Scenario: Execute scenario successfully
- **WHEN** every enabled step execution passes
- **THEN** the scenario execution status is passed and the report contains each step result

#### Scenario: Execute scenario with failed step
- **WHEN** any enabled step execution fails or errors
- **THEN** the scenario execution status is failed or error and the report identifies the failed step

#### Scenario: Execute scenario with disabled step
- **WHEN** a scenario contains disabled steps
- **THEN** disabled steps are not executed and are represented as skipped in the report

### Requirement: API automation page
The system SHALL expose an "接口自动化" route in the interface testing module with MeterSphere-style scenario list, toolbar actions, and a scenario editor drawer.

#### Scenario: Open automation page
- **WHEN** a user clicks "接口自动化" in the top navigation
- **THEN** the system displays the scenario management page with list, search/filter toolbar, and create action

#### Scenario: Edit scenario steps
- **WHEN** a user opens the scenario editor drawer
- **THEN** the system allows selecting existing interfaces as steps, changing order, toggling enabled state, and saving the scenario

#### Scenario: Advanced automation controls
- **WHEN** a user clicks unsupported advanced controls such as local execution, controller, import/export, sharing, or scheduled task
- **THEN** the system shows a clear capability-boundary message instead of silently failing
