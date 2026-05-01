# DClaude API Testing Platform

基于 OpenSpec 驱动开发的测试平台首版实现，当前聚焦 API 测试能力，参考 MeterSphere 的常见工作流，覆盖环境管理、接口用例维护、单次执行、断言校验、变量提取和执行历史。

## 技术栈

- 后端: FastAPI + SQLAlchemy + SQLite + HTTPX
- 前端: React + Vite + Ant Design
- 规格管理: OpenSpec

## 当前能力

- 管理执行环境、基础地址和键值变量
- 管理接口测试用例，包含 Query、Header、Body、断言和提取规则
- 使用 `{{variable}}` 模板执行变量替换
- 执行单条接口用例并保存请求快照、响应、断言结果和提取值
- 浏览执行历史和执行详情

## 目录结构

```text
backend/      FastAPI 服务、数据模型、执行引擎、测试
frontend/     React + Ant Design 工作台
openspec/     OpenSpec change/spec artifacts
Makefile      常用安装、运行、测试命令
```

## 本地运行

1. 安装后端依赖:

   ```bash
   make backend-install
   ```

2. 启动后端:

   ```bash
   make backend-dev
   ```

3. 安装前端依赖:

   ```bash
   make frontend-install
   ```

4. 启动前端:

   ```bash
   make frontend-dev
   ```

5. 构建前端:

   ```bash
   make frontend-build
   ```

6. 运行后端测试:

   ```bash
   make backend-test
   ```

## 默认配置

- 后端 API 地址: `http://localhost:8001/api`
- 前端开发地址: `http://localhost:5173`
- SQLite 数据文件: `data/app.db`

可通过环境变量覆盖:

- `DCLAUDE_DATABASE_URL`
- `DCLAUDE_DATA_DIR`
- `DCLAUDE_CORS_ORIGINS`
- `VITE_API_BASE_URL`

## 已知限制

- 当前只支持单用例执行，不支持多步骤场景编排
- 断言仅覆盖状态码、Header、Body 包含、JSONPath
- 提取仅覆盖 Header 和 JSONPath
- 未包含鉴权、项目隔离、OpenAPI 导入、CI 集成
