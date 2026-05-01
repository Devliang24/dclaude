## Why

接口测试模块已有基础功能，但页面组织仍偏原型: 左侧列表 + 右侧表单。参考 MeterSphere API 测试模块后，需要进一步调整为更贴近成熟测试平台的工作台布局，让用户围绕模块树、接口列表、详情抽屉、执行结果和报告历史完成高频操作。

## What Changes

- 顶部二级导航文案调整为更贴近接口测试模块: 接口定义、环境配置、测试报告。
- 接口定义页改为模块树 + 列表工具栏 + 表格 + 抽屉编辑器的布局。
- 接口编辑器保留现有请求、参数、Header、Body、断言、提取规则能力，但改为抽屉交互。
- 执行结果改为独立抽屉展示，避免挤占接口列表主视图。
- 环境配置和测试报告页统一采用紧凑工具栏、筛选和表格操作风格。

## Capabilities

### New Capabilities

- `api-test-workbench-ui`: 管理接口测试模块的 MeterSphere 风格页面布局、导航文案和核心交互。

### Modified Capabilities

- None.

## Impact

- 修改前端应用壳二级导航: `frontend/src/App.tsx`
- 重构接口定义页: `frontend/src/pages/CasesPage.tsx`
- 调整环境配置和测试报告页面视觉与筛选交互: `frontend/src/pages/EnvironmentsPage.tsx`, `frontend/src/pages/HistoryPage.tsx`
- 补充全局工作台样式: `frontend/src/index.css`
- 不修改后端 API、SQLite 数据模型或执行引擎。
