## Why

MeterSphere 的接口调试页是接口测试模块的高频入口，支持先临时构造请求、执行验证响应，再决定是否保存为正式接口。当前平台只有已保存接口的定义和执行，需要补充独立调试工作台来承载新建请求、cURL 导入、服务端执行、响应内容查看和保存为接口的流程。

## What Changes

- 顶部接口测试子菜单新增“接口调试”，并将一级菜单默认入口切换到调试页。
- 新增前端接口调试页，包含左侧调试请求列表、新建/导入/搜索/重命名/删除，以及右侧请求编辑与响应结果区域。
- 支持 HTTP 协议、请求方法、完整 URL、Query、Headers、Body、断言和提取规则配置。
- 支持服务端执行模式；本地执行模式在 UI 中展示但当前禁用，等待后续 task-runner 能力。
- 新增后端临时调试执行接口，不持久化执行历史。
- 支持将调试请求保存为正式接口定义。

## Capabilities

### New Capabilities

- `api-test-debug-workbench`: 管理接口调试页的新建请求、导入 cURL、执行、响应查看和保存为接口定义流程。

### Modified Capabilities

- None.

## Impact

- 修改前端导航和路由: `frontend/src/App.tsx`
- 新增调试页: `frontend/src/pages/DebugPage.tsx`
- 扩展前端 API client 和类型定义
- 新增后端 debug router 和临时执行 schema/service
- 补充后端测试覆盖调试执行
