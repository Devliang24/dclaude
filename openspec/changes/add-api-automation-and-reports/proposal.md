## Why

当前接口测试平台已具备接口调试、接口定义、环境配置和用例执行历史，但缺少 MeterSphere 风格的“接口自动化/场景管理”能力，用户无法把多个接口编排成场景并查看场景级报告。

本次变更补齐场景自动化核心闭环：创建场景、管理步骤、服务端顺序执行、沉淀场景报告，并增强测试报告页面同时承载用例报告和场景报告。

## What Changes

- 新增接口自动化页面，提供场景列表、模块/视图筛选、创建/编辑抽屉、步骤编排、启停步骤、复制、删除和执行入口。
- 新增后端场景、场景步骤和场景执行记录模型，支持场景 CRUD、复制、删除、服务端顺序执行和报告查询。
- 场景步骤复用现有接口定义/用例执行能力，按步骤顺序运行，汇总每步状态、耗时、响应码、断言和错误信息。
- 测试报告页拆分为“用例报告”和“场景报告”，支持搜索、状态筛选、详情抽屉和步骤响应查看。
- 对 MeterSphere 文档中的本地执行、控制器、导入导出、分享、定时任务等高级能力先提供清晰入口和能力边界提示，不在本次实现完整后端。

## Capabilities

### New Capabilities
- `api-automation-scenarios`: 场景管理、步骤编排、场景复制、服务端顺序执行和场景执行记录。
- `api-test-reporting`: 用例报告与场景报告的统一查看、筛选和详情预览。

### Modified Capabilities

None.

## Impact

- Backend: SQLAlchemy models, Pydantic schemas, FastAPI routers, execution service and API tests.
- Frontend: top navigation route, API client/types, new automation page, report page enhancements and shared execution detail rendering.
- Database: SQLite auto-create adds `api_scenarios`, `api_scenario_steps`, and `scenario_executions` tables.
