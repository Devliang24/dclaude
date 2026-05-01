## ADDED Requirements

### Requirement: API definition page exposes MeterSphere-style list modes
The system SHALL show API definition list modes for "API", "CASE", and "MOCK" within the interface definition page. The API mode MUST display existing interface definitions.

#### Scenario: Switch API definition list mode
- **WHEN** a user selects API, CASE, or MOCK mode
- **THEN** the page updates the main content area to the selected mode

### Requirement: API definition toolbar exposes view, filter, share, import, and create actions
The system SHALL provide toolbar actions for view selection, advanced filtering, share, import, scheduled import, refresh, and creating a new interface.

#### Scenario: Open advanced filter
- **WHEN** a user clicks the filter action
- **THEN** the system opens an advanced filter drawer

#### Scenario: Open import dialog
- **WHEN** a user clicks import
- **THEN** the system opens an import dialog with file import, Swagger URL, and scheduled import entries

### Requirement: Advanced filter narrows the API list
The system SHALL filter the API list by name, path, method, and environment using the values submitted from the advanced filter drawer.

#### Scenario: Apply advanced filter
- **WHEN** a user applies filter criteria
- **THEN** the API table only shows rows matching the criteria

### Requirement: API details open in a preview drawer
The system SHALL open a right-side details drawer when a user clicks an API name. The drawer MUST include tabs for API document, request configuration, CASE, MOCK, and change history.

#### Scenario: Open API details
- **WHEN** a user clicks an API name in the API table
- **THEN** the system opens the details drawer and displays the selected API definition
