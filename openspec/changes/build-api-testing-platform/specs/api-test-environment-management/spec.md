## ADDED Requirements

### Requirement: Users can manage execution environments
The system SHALL allow users to create, edit, list, and delete execution environments. Each environment MUST include a unique name and MAY include a base URL and key-value variables.

#### Scenario: Create an environment with variables
- **WHEN** a user creates an environment with a name, base URL, and one or more variables
- **THEN** the system stores the environment and its variables for later execution use

#### Scenario: List environments
- **WHEN** a user requests the environment list
- **THEN** the system returns all environments with their names, base URLs, and variable summaries

### Requirement: Users can select an environment when editing or running a case
The system SHALL allow a test case to reference a default environment and SHALL allow a user to override the environment at execution time.

#### Scenario: Save a default environment on a test case
- **WHEN** a user selects a default environment while editing a test case
- **THEN** the system stores the environment reference on that test case

#### Scenario: Override the environment at execution time
- **WHEN** a user runs a test case and selects a different environment than the default
- **THEN** the system executes the case with the selected environment without overwriting the stored default environment
