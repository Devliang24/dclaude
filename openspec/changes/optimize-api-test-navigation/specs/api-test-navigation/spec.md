## ADDED Requirements

### Requirement: Left navigation exposes API testing as the primary module
The system SHALL show "接口测试" as the primary left navigation module for the current API testing workspace.

#### Scenario: User views any API testing page
- **WHEN** a user opens the API case, environment, or execution history page
- **THEN** the left navigation displays "接口测试" as the active primary module

### Requirement: Top navigation exposes API testing submenus
The system SHALL show the API testing submenus in the top navigation for the active API testing module. The submenus MUST include "接口用例", "环境管理", and "执行历史".

#### Scenario: User switches between API testing submenus
- **WHEN** a user clicks "接口用例", "环境管理", or "执行历史" in the top navigation
- **THEN** the application navigates to the corresponding page and highlights the selected submenu

#### Scenario: User opens a page by direct route
- **WHEN** a user directly opens `/cases`, `/environments`, or `/history`
- **THEN** the top navigation highlights the submenu that corresponds to the current route
