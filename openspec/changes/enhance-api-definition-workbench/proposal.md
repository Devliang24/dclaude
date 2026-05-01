## Why

当前接口定义页已经有模块树、接口列表和抽屉编辑，但与 MeterSphere 接口定义文档相比，还缺少 API/CASE/MOCK 列表切换、协议视图、视图/筛选/分享/导入等工具栏入口，以及点击接口后的详情预览体验。需要进一步对齐接口定义模块的页面布局和交互骨架。

## What Changes

- 接口定义页顶部增加 HTTP 协议视图和 API/CASE/MOCK 列表切换。
- 列表工具栏增加视图、筛选、分享、导入、定时导入等入口。
- 增加高级筛选抽屉，支持按接口名称、路径、方法和环境筛选当前列表。
- 增加导入接口弹窗，展示文件导入、Swagger URL、定时导入三个入口并给出当前支持边界。
- 点击接口名称打开详情抽屉，展示 API 文档、请求配置、用例、Mock 和变更记录视图。
- 保留现有新建、编辑、复制、删除、执行能力。

## Capabilities

### New Capabilities

- `api-definition-workbench`: 管理接口定义页的 MeterSphere 风格列表、工具栏、筛选、导入入口和接口详情预览。

### Modified Capabilities

- None.

## Impact

- 修改前端接口定义页: `frontend/src/pages/CasesPage.tsx`
- 扩展全局工作台样式: `frontend/src/index.css`
- 不修改后端 API、数据库模型或执行引擎。
