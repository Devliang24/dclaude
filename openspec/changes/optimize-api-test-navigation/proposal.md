## Why

当前侧边栏直接展示接口用例、环境管理、执行历史，层级更像页面列表。为了贴近 TAPD 这类研发协作工具的模块化导航，需要将“接口测试”作为一级模块放在左侧，顶部展示该模块下的子菜单，让后续扩展更多测试模块时导航结构更清晰。

## What Changes

- 左侧菜单调整为一级业务模块导航，当前仅展示并选中“接口测试”。
- 顶部导航调整为当前模块下的二级菜单，包含“接口用例”、“环境管理”、“执行历史”。
- 保持现有页面路由和功能不变，访问 `/cases`、`/environments`、`/history` 仍然进入对应页面。
- 优化头部布局，减少营销式标题，改为更接近工作台的紧凑导航。

## Capabilities

### New Capabilities

- `api-test-navigation`: 管理接口测试模块的一级菜单和顶部子菜单导航行为。

### Modified Capabilities

- None.

## Impact

- 修改前端应用壳布局: `frontend/src/App.tsx`
- 修改全局样式: `frontend/src/index.css`
- 不修改后端 API、数据模型或现有页面业务逻辑。
