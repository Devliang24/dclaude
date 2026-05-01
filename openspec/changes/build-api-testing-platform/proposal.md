## Why

团队需要一个可自托管、可快速迭代的测试平台，用来承载后续测试能力建设。第一阶段先落地接口测试，参考 MeterSphere 的 API 测试工作流，优先覆盖接口定义、环境管理、调试执行、断言校验和执行记录这些高频能力。

## What Changes

- 新建基于 FastAPI + SQLite 的后端服务，提供接口测试用例、环境、执行记录的 REST API。
- 新建基于 React + Ant Design 的前端工作台，提供接口测试用例编辑、环境配置、单次执行和历史查看界面。
- 支持以环境变量驱动的请求组装和执行，覆盖方法、URL、Query、Header、Body、断言和结果提取。
- 持久化每次执行的请求快照、响应内容、断言结果和提取结果，形成可追溯的执行历史。

## Capabilities

### New Capabilities

- `api-test-case-management`: 管理接口测试用例，包含请求定义、断言规则和提取规则的维护能力。
- `api-test-execution`: 执行接口测试用例，完成变量替换、HTTP 调用、断言校验与执行结果留痕。
- `api-test-environment-management`: 管理测试环境、基础地址和环境变量，并支持执行时选择环境。

### Modified Capabilities

- None.

## Impact

- 新增 `backend/` 后端工程，包含 FastAPI 服务、SQLite 数据模型和执行引擎。
- 新增 `frontend/` 前端工程，包含 React + Ant Design 界面。
- 引入 HTTP 请求执行、JSON 路径读取、前后端本地联调的基础依赖与运行脚本。
