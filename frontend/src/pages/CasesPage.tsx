import {
  ClockCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  EyeOutlined,
  FileTextOutlined,
  FilterOutlined,
  FolderOpenOutlined,
  ImportOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  ShareAltOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Col,
  Descriptions,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Select,
  Space,
  Spin,
  Switch,
  Table,
  Tabs,
  Tag,
  Tree,
  Typography,
  message,
} from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { DataNode } from 'antd/es/tree';
import type { Key } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { ExecutionDetails } from '../components/ExecutionDetails';
import type { ApiTestCase, ApiTestCasePayload, ApiTestCaseSummary, Environment, Execution } from '../types';
import { formatDateTime, prettyPrint } from '../utils';

const { TextArea } = Input;
const { Title, Text } = Typography;

const EMPTY_KEY_VALUE = { key: '', value: '', enabled: true };
const EMPTY_ASSERTION = { name: '', type: 'status_code', operator: 'equals', expression: null, expected: '' } as const;
const EMPTY_EXTRACTION = { name: '', source: 'jsonpath', expression: '', variable_name: '' } as const;
const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
type ListMode = 'api' | 'case' | 'mock';

interface AdvancedFilters {
  name?: string;
  path?: string;
  method?: string;
  environmentId?: number;
}

function createBlankCase(): ApiTestCasePayload {
  return {
    name: '',
    description: null,
    method: 'GET',
    url: '',
    body_mode: 'none',
    body_text: null,
    query_params: [],
    headers: [],
    default_environment_id: null,
    assertions: [],
    extractions: [],
  };
}

function normalizeCasePayload(values: ApiTestCasePayload): ApiTestCasePayload {
  return {
    ...values,
    name: values.name.trim(),
    description: values.description?.trim() || null,
    url: values.url.trim(),
    body_text: values.body_mode === 'none' ? null : values.body_text ?? '',
    query_params: (values.query_params || []).filter((item) => item.key.trim()),
    headers: (values.headers || []).filter((item) => item.key.trim()),
    assertions: (values.assertions || [])
      .filter((item) => item.name.trim())
      .map((item) => ({ ...item, expression: item.expression?.trim() || null })),
    extractions: (values.extractions || [])
      .filter((item) => item.name.trim() && item.variable_name.trim())
      .map((item) => ({ ...item, expression: item.expression.trim(), variable_name: item.variable_name.trim() })),
  };
}

function methodColor(method: string): string {
  const colors: Record<string, string> = {
    GET: 'green',
    POST: 'blue',
    PUT: 'orange',
    PATCH: 'gold',
    DELETE: 'red',
  };
  return colors[method] ?? 'default';
}

export function CasesPage() {
  const [form] = Form.useForm<ApiTestCasePayload>();
  const [filterForm] = Form.useForm<AdvancedFilters>();
  const [cases, setCases] = useState<ApiTestCaseSummary[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedCaseId, setSelectedCaseId] = useState<number | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [moduleKey, setModuleKey] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [methodFilter, setMethodFilter] = useState<string | undefined>();
  const [protocolView, setProtocolView] = useState('HTTP');
  const [listMode, setListMode] = useState<ListMode>('api');
  const [viewMode, setViewMode] = useState('module');
  const [filters, setFilters] = useState<AdvancedFilters>({});
  const [filterOpen, setFilterOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailCase, setDetailCase] = useState<ApiTestCase | null>(null);
  const [runModalOpen, setRunModalOpen] = useState(false);
  const [runCaseId, setRunCaseId] = useState<number | null>(null);
  const [runEnvironmentId, setRunEnvironmentId] = useState<number | null>(null);
  const [lastExecution, setLastExecution] = useState<Execution | null>(null);
  const [resultDrawerOpen, setResultDrawerOpen] = useState(false);

  const filteredCases = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    return cases.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.name.toLowerCase().includes(normalized) ||
        item.url.toLowerCase().includes(normalized) ||
        item.method.toLowerCase().includes(normalized);
      const matchesMethod = !methodFilter || item.method === methodFilter;
      const matchesFilterName = !filters.name || item.name.toLowerCase().includes(filters.name.toLowerCase());
      const matchesFilterPath = !filters.path || item.url.toLowerCase().includes(filters.path.toLowerCase());
      const matchesFilterMethod = !filters.method || item.method === filters.method;
      const matchesFilterEnvironment =
        !filters.environmentId || item.default_environment?.id === filters.environmentId;
      return (
        matchesSearch &&
        matchesMethod &&
        matchesFilterName &&
        matchesFilterPath &&
        matchesFilterMethod &&
        matchesFilterEnvironment
      );
    });
  }, [cases, filters, methodFilter, searchText]);

  const moduleTreeData = useMemo<DataNode[]>(
    () => [
      {
        key: 'all',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>全部接口</span>
            <Tag>{cases.length}</Tag>
          </Space>
        ),
      },
      {
        key: 'default',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>默认模块</span>
            <Tag>{cases.length}</Tag>
          </Space>
        ),
      },
      {
        key: 'ungrouped',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>未分组</span>
            <Tag>{cases.length}</Tag>
          </Space>
        ),
      },
    ],
    [cases.length],
  );

  const loadCases = async () => {
    setLoadingList(true);
    try {
      setCases(await api.listCases());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingList(false);
    }
  };

  const loadEnvironments = async () => {
    try {
      setEnvironments(await api.listEnvironments());
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  useEffect(() => {
    void loadCases();
    void loadEnvironments();
  }, []);

  const openCreate = () => {
    setSelectedCaseId(null);
    setLastExecution(null);
    form.setFieldsValue(createBlankCase());
    setEditorOpen(true);
  };

  const openEdit = async (caseId: number) => {
    setSelectedCaseId(caseId);
    setEditorOpen(true);
    setLoadingDetail(true);
    try {
      const detail = await api.getCase(caseId);
      form.setFieldsValue({
        ...detail,
        description: detail.description ?? null,
        body_text: detail.body_text ?? null,
      });
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const openDetail = async (caseId: number) => {
    setDetailOpen(true);
    setLoadingDetail(true);
    try {
      setDetailCase(await api.getCase(caseId));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSave = async () => {
    try {
      const values = normalizeCasePayload(await form.validateFields());
      setSaving(true);
      if (selectedCaseId) {
        await api.updateCase(selectedCaseId, values);
        message.success('接口已更新');
      } else {
        await api.createCase(values);
        message.success('接口已创建');
      }
      setEditorOpen(false);
      await loadCases();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (caseId: number) => {
    try {
      await api.deleteCase(caseId);
      message.success('接口已删除');
      setSelectedRowKeys((keys) => keys.filter((key) => key !== caseId));
      await loadCases();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleBatchDelete = async () => {
    try {
      await Promise.all(selectedRowKeys.map((key) => api.deleteCase(Number(key))));
      message.success('已删除选中接口');
      setSelectedRowKeys([]);
      await loadCases();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDuplicate = async (caseId: number) => {
    try {
      await api.duplicateCase(caseId);
      message.success('已复制接口');
      await loadCases();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openRunModal = (caseId: number, environmentId: number | null) => {
    setRunCaseId(caseId);
    setRunEnvironmentId(environmentId);
    setRunModalOpen(true);
  };

  const handleExecute = async () => {
    if (!runCaseId) return;
    try {
      setExecuting(true);
      const execution = await api.executeCase(runCaseId, runEnvironmentId);
      setLastExecution(execution);
      setResultDrawerOpen(true);
      setRunModalOpen(false);
      message.success('执行完成');
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setExecuting(false);
    }
  };

  const columns: ColumnsType<ApiTestCaseSummary> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 72,
      render: (id: number) => `#${id}`,
    },
    {
      title: '协议',
      key: 'protocol',
      width: 88,
      render: () => <Tag color="geekblue">{protocolView}</Tag>,
    },
    {
      title: '请求方法',
      dataIndex: 'method',
      key: 'method',
      width: 110,
      render: (method: string) => <Tag color={methodColor(method)}>{method}</Tag>,
    },
    {
      title: '接口名称',
      key: 'name',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Button type="link" className="table-link" onClick={() => void openDetail(record.id)}>
            {record.name}
          </Button>
          <Text type="secondary" className="path-text">
            {record.url}
          </Text>
        </Space>
      ),
    },
    {
      title: '所属模块',
      key: 'module',
      width: 120,
      render: () => '默认模块',
    },
    {
      title: '默认环境',
      key: 'environment',
      width: 140,
      render: (_, record) => record.default_environment?.name ?? '-',
    },
    {
      title: '更新时间',
      dataIndex: 'updated_at',
      key: 'updated_at',
      width: 190,
      render: formatDateTime,
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (_, record) => (
        <Space size={4}>
          <Button type="text" icon={<EyeOutlined />} onClick={() => void openDetail(record.id)}>
            详情
          </Button>
          <Button
            type="text"
            icon={<PlayCircleOutlined />}
            onClick={() => openRunModal(record.id, record.default_environment?.id ?? null)}
          >
            执行
          </Button>
          <Button type="text" icon={<EditOutlined />} onClick={() => void openEdit(record.id)}>
            编辑
          </Button>
          <Button type="text" icon={<CopyOutlined />} onClick={() => void handleDuplicate(record.id)}>
            复制
          </Button>
          <Popconfirm title="确定删除这个接口吗？" onConfirm={() => void handleDelete(record.id)}>
            <Button type="text" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="workbench-grid">
      <aside className="module-tree-panel">
        <div className="module-tree-header">
          <Text strong>接口模块</Text>
          <Button type="text" size="small" icon={<ReloadOutlined />} onClick={() => void loadCases()} />
        </div>
        <Input size="small" prefix={<SearchOutlined />} placeholder="搜索模块" />
        <Tree
          blockNode
          showLine
          selectedKeys={[moduleKey]}
          treeData={moduleTreeData}
          onSelect={(keys) => setModuleKey(String(keys[0] ?? 'all'))}
        />
      </aside>

      <section className="workspace-panel">
        <div className="panel-header">
          <Space direction="vertical" size={2}>
            <Title level={4}>接口定义</Title>
            <Text type="secondary">按模块维护接口资产，并在列表中完成编辑、复制和执行。</Text>
          </Space>
          <Space wrap>
            <Select
              value={protocolView}
              onChange={setProtocolView}
              style={{ width: 104 }}
              options={[
                { label: 'HTTP', value: 'HTTP' },
                { label: 'DUBBO', value: 'DUBBO', disabled: true },
                { label: 'TCP', value: 'TCP', disabled: true },
              ]}
            />
            <Button icon={<ReloadOutlined />} onClick={() => void loadCases()}>
              刷新
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新建接口
            </Button>
          </Space>
        </div>

        <div className="definition-mode-row">
          <Radio.Group
            value={listMode}
            onChange={(event) => setListMode(event.target.value)}
            optionType="button"
            buttonStyle="solid"
            options={[
              { label: `API (${cases.length})`, value: 'api' },
              { label: 'CASE', value: 'case' },
              { label: 'MOCK', value: 'mock' },
            ]}
          />
        </div>

        <div className="toolbar-row">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="搜索接口名称、路径或方法"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              style={{ width: 280 }}
            />
            <Select
              allowClear
              placeholder="请求方法"
              value={methodFilter}
              onChange={setMethodFilter}
              style={{ width: 140 }}
              options={HTTP_METHODS.map((method) => ({ label: method, value: method }))}
            />
            <Select
              value={viewMode}
              onChange={setViewMode}
              style={{ width: 130 }}
              options={[
                { label: '模块视图', value: 'module' },
                { label: '列表视图', value: 'list' },
              ]}
            />
            <Button
              icon={<FilterOutlined />}
              onClick={() => {
                filterForm.setFieldsValue(filters);
                setFilterOpen(true);
              }}
            >
              筛选
            </Button>
            <Dropdown
              menu={{
                items: [
                  { key: 'copy', label: '复制分享链接' },
                  { key: 'scope', label: '设置分享范围' },
                ],
                onClick: () => message.info('分享权限模型待接入，当前仅保留入口。'),
              }}
            >
              <Button icon={<ShareAltOutlined />}>
                分享 <DownOutlined />
              </Button>
            </Dropdown>
            <Button icon={<ImportOutlined />} onClick={() => setImportOpen(true)}>
              导入
            </Button>
            <Button icon={<ClockCircleOutlined />} onClick={() => setImportOpen(true)}>
              定时导入
            </Button>
          </Space>
          <Space>
            <Text type="secondary">已选 {selectedRowKeys.length} 项</Text>
            <Popconfirm title="确定删除选中接口吗？" onConfirm={() => void handleBatchDelete()}>
              <Button danger disabled={!selectedRowKeys.length}>
                批量删除
              </Button>
            </Popconfirm>
          </Space>
        </div>

        {listMode === 'api' && (
          <Table
            className="compact-table"
            rowKey="id"
            loading={loadingList}
            columns={columns}
            dataSource={filteredCases}
            rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
            pagination={{ pageSize: 10, showSizeChanger: false }}
            locale={{ emptyText: <Empty description="还没有接口定义" /> }}
          />
        )}

        {listMode === 'case' && (
          <div className="mode-placeholder">
            <FileTextOutlined />
            <Title level={5}>CASE 列表</Title>
            <Text type="secondary">当前后端尚未拆分独立接口用例资产，后续会在这里展示接口下的用例列表和批量生成入口。</Text>
          </div>
        )}

        {listMode === 'mock' && (
          <div className="mode-placeholder">
            <FileTextOutlined />
            <Title level={5}>MOCK 列表</Title>
            <Text type="secondary">Mock 服务模型尚未接入，当前先保留与 MeterSphere 一致的功能入口。</Text>
          </div>
        )}
      </section>

      <Drawer
        forceRender
        width={980}
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={selectedCaseId ? '编辑接口' : '新建接口'}
        extra={
          <Space>
            <Button
              icon={<PlayCircleOutlined />}
              disabled={!selectedCaseId}
              loading={executing}
              onClick={() => openRunModal(selectedCaseId!, form.getFieldValue('default_environment_id') ?? null)}
            >
              执行
            </Button>
            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void handleSave()}>
              保存
            </Button>
          </Space>
        }
      >
        {loadingDetail ? (
          <div className="centered-panel">
            <Spin />
          </div>
        ) : (
          <Form form={form} layout="vertical" className="drawer-form">
            <Row gutter={12}>
              <Col xs={24} md={8}>
                <Form.Item label="接口名称" name="name" rules={[{ required: true, message: '请输入接口名称' }]}>
                  <Input placeholder="例如: 获取用户详情" />
                </Form.Item>
              </Col>
              <Col xs={24} md={5}>
                <Form.Item label="请求方法" name="method" rules={[{ required: true, message: '请选择请求方法' }]}>
                  <Select options={HTTP_METHODS.map((value) => ({ label: value, value }))} />
                </Form.Item>
              </Col>
              <Col xs={24} md={11}>
                <Form.Item label="目标地址" name="url" rules={[{ required: true, message: '请输入目标地址' }]}>
                  <Input placeholder="/users/{{userId}} 或 https://api.example.com/users/1" />
                </Form.Item>
              </Col>
            </Row>

            <Tabs
              items={[
                {
                  key: 'base',
                  label: '基础信息',
                  children: (
                    <Row gutter={12}>
                      <Col xs={24} md={12}>
                        <Form.Item label="默认环境" name="default_environment_id">
                          <Select
                            allowClear
                            options={environments.map((item) => ({ label: item.name, value: item.id }))}
                            placeholder="执行时可覆盖"
                          />
                        </Form.Item>
                      </Col>
                      <Col xs={24} md={12}>
                        <Form.Item label="描述" name="description">
                          <Input placeholder="这条接口用于验证什么" />
                        </Form.Item>
                      </Col>
                    </Row>
                  ),
                },
                {
                  key: 'query',
                  label: 'Query',
                  children: (
                    <Form.List name="query_params">
                      {(fields, { add, remove }) => (
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                          <Button onClick={() => add({ ...EMPTY_KEY_VALUE })}>新增 Query 参数</Button>
                          {fields.length === 0 && <Empty description="没有 Query 参数" />}
                          {fields.map((field) => (
                            <Space key={field.key} align="baseline" wrap>
                              <Form.Item {...field} name={[field.name, 'key']}>
                                <Input placeholder="Key" />
                              </Form.Item>
                              <Form.Item {...field} name={[field.name, 'value']}>
                                <Input placeholder="Value" style={{ width: 300 }} />
                              </Form.Item>
                              <Form.Item {...field} name={[field.name, 'enabled']} valuePropName="checked">
                                <Switch checkedChildren="启用" unCheckedChildren="停用" />
                              </Form.Item>
                              <Button danger onClick={() => remove(field.name)}>
                                删除
                              </Button>
                            </Space>
                          ))}
                        </Space>
                      )}
                    </Form.List>
                  ),
                },
                {
                  key: 'headers',
                  label: 'Headers',
                  children: (
                    <Form.List name="headers">
                      {(fields, { add, remove }) => (
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                          <Button onClick={() => add({ ...EMPTY_KEY_VALUE })}>新增 Header</Button>
                          {fields.length === 0 && <Empty description="没有 Headers" />}
                          {fields.map((field) => (
                            <Space key={field.key} align="baseline" wrap>
                              <Form.Item {...field} name={[field.name, 'key']}>
                                <Input placeholder="Header 名称" />
                              </Form.Item>
                              <Form.Item {...field} name={[field.name, 'value']}>
                                <Input placeholder="Header 值" style={{ width: 300 }} />
                              </Form.Item>
                              <Form.Item {...field} name={[field.name, 'enabled']} valuePropName="checked">
                                <Switch checkedChildren="启用" unCheckedChildren="停用" />
                              </Form.Item>
                              <Button danger onClick={() => remove(field.name)}>
                                删除
                              </Button>
                            </Space>
                          ))}
                        </Space>
                      )}
                    </Form.List>
                  ),
                },
                {
                  key: 'body',
                  label: 'Body',
                  children: (
                    <Space direction="vertical" size={12} style={{ width: '100%' }}>
                      <Form.Item label="Body 模式" name="body_mode">
                        <Radio.Group
                          options={[
                            { label: 'None', value: 'none' },
                            { label: 'JSON', value: 'json' },
                            { label: 'Raw', value: 'raw' },
                          ]}
                        />
                      </Form.Item>
                      <Form.Item noStyle shouldUpdate>
                        {({ getFieldValue }) =>
                          getFieldValue('body_mode') === 'none' ? (
                            <Text type="secondary">当前模式不发送请求体。</Text>
                          ) : (
                            <Form.Item label="请求体" name="body_text">
                              <TextArea rows={10} placeholder='{"id": "{{userId}}"}' />
                            </Form.Item>
                          )
                        }
                      </Form.Item>
                    </Space>
                  ),
                },
                {
                  key: 'assertions',
                  label: '断言',
                  children: (
                    <Form.List name="assertions">
                      {(fields, { add, remove }) => (
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                          <Button onClick={() => add({ ...EMPTY_ASSERTION })}>新增断言</Button>
                          {fields.length === 0 && <Empty description="没有断言规则" />}
                          {fields.map((field) => (
                            <div className="rule-block" key={field.key}>
                              <Row gutter={12}>
                                <Col xs={24} md={7}>
                                  <Form.Item
                                    {...field}
                                    label="断言名称"
                                    name={[field.name, 'name']}
                                    rules={[{ required: true, message: '请输入断言名称' }]}
                                  >
                                    <Input placeholder="例如: 状态码 200" />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={5}>
                                  <Form.Item {...field} label="类型" name={[field.name, 'type']}>
                                    <Select
                                      options={[
                                        { label: '状态码', value: 'status_code' },
                                        { label: 'Body 包含', value: 'body_contains' },
                                        { label: 'Header', value: 'header' },
                                        { label: 'JSONPath', value: 'jsonpath' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={4}>
                                  <Form.Item {...field} label="操作符" name={[field.name, 'operator']}>
                                    <Select
                                      options={[
                                        { label: '等于', value: 'equals' },
                                        { label: '包含', value: 'contains' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={5}>
                                  <Form.Item {...field} label="表达式" name={[field.name, 'expression']}>
                                    <Input placeholder="Header 或 JSONPath" />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={3}>
                                  <Form.Item label="操作">
                                    <Button danger onClick={() => remove(field.name)}>
                                      删除
                                    </Button>
                                  </Form.Item>
                                </Col>
                              </Row>
                              <Form.Item
                                {...field}
                                label="期望值"
                                name={[field.name, 'expected']}
                                rules={[{ required: true, message: '请输入期望值' }]}
                              >
                                <Input placeholder="200 / Alice / application/json" />
                              </Form.Item>
                            </div>
                          ))}
                        </Space>
                      )}
                    </Form.List>
                  ),
                },
                {
                  key: 'extractions',
                  label: '提取',
                  children: (
                    <Form.List name="extractions">
                      {(fields, { add, remove }) => (
                        <Space direction="vertical" size={12} style={{ width: '100%' }}>
                          <Button onClick={() => add({ ...EMPTY_EXTRACTION })}>新增提取规则</Button>
                          {fields.length === 0 && <Empty description="没有提取规则" />}
                          {fields.map((field) => (
                            <div className="rule-block" key={field.key}>
                              <Row gutter={12}>
                                <Col xs={24} md={6}>
                                  <Form.Item
                                    {...field}
                                    label="规则名称"
                                    name={[field.name, 'name']}
                                    rules={[{ required: true, message: '请输入规则名称' }]}
                                  >
                                    <Input placeholder="提取 requestId" />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={5}>
                                  <Form.Item {...field} label="来源" name={[field.name, 'source']}>
                                    <Select
                                      options={[
                                        { label: 'JSONPath', value: 'jsonpath' },
                                        { label: 'Header', value: 'header' },
                                      ]}
                                    />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={6}>
                                  <Form.Item
                                    {...field}
                                    label="表达式"
                                    name={[field.name, 'expression']}
                                    rules={[{ required: true, message: '请输入提取表达式' }]}
                                  >
                                    <Input placeholder="$.data.id / x-request-id" />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={5}>
                                  <Form.Item
                                    {...field}
                                    label="变量名"
                                    name={[field.name, 'variable_name']}
                                    rules={[{ required: true, message: '请输入变量名' }]}
                                  >
                                    <Input placeholder="request_id" />
                                  </Form.Item>
                                </Col>
                                <Col xs={24} md={2}>
                                  <Form.Item label="操作">
                                    <Button danger onClick={() => remove(field.name)}>
                                      删除
                                    </Button>
                                  </Form.Item>
                                </Col>
                              </Row>
                            </div>
                          ))}
                        </Space>
                      )}
                    </Form.List>
                  ),
                },
              ]}
            />
          </Form>
        )}
      </Drawer>

      <Modal
        open={runModalOpen}
        title="执行接口"
        onCancel={() => setRunModalOpen(false)}
        onOk={() => void handleExecute()}
        confirmLoading={executing}
      >
        <Form layout="vertical">
          <Form.Item label="执行环境">
            <Select
              allowClear
              value={runEnvironmentId}
              onChange={(value) => setRunEnvironmentId(value ?? null)}
              options={environments.map((item) => ({ label: item.name, value: item.id }))}
              placeholder="为空时使用绝对 URL 或接口默认环境"
            />
          </Form.Item>
        </Form>
      </Modal>

      <Drawer
        width={920}
        open={resultDrawerOpen}
        onClose={() => setResultDrawerOpen(false)}
        title={lastExecution ? `执行结果 #${lastExecution.id}` : '执行结果'}
      >
        <ExecutionDetails execution={lastExecution} />
      </Drawer>

      <Drawer
        width={860}
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        title="高级筛选"
        extra={
          <Space>
            <Button
              onClick={() => {
                filterForm.resetFields();
                setFilters({});
              }}
            >
              重置
            </Button>
            <Button
              type="primary"
              onClick={() => {
                setFilters(filterForm.getFieldsValue());
                setFilterOpen(false);
              }}
            >
              应用筛选
            </Button>
          </Space>
        }
      >
        <Form form={filterForm} layout="vertical">
          <Form.Item label="接口名称" name="name">
            <Input placeholder="按接口名称筛选" />
          </Form.Item>
          <Form.Item label="接口路径" name="path">
            <Input placeholder="/users 或 users" />
          </Form.Item>
          <Form.Item label="请求方法" name="method">
            <Select allowClear options={HTTP_METHODS.map((method) => ({ label: method, value: method }))} />
          </Form.Item>
          <Form.Item label="默认环境" name="environmentId">
            <Select
              allowClear
              options={environments.map((item) => ({ label: item.name, value: item.id }))}
              placeholder="按默认环境筛选"
            />
          </Form.Item>
        </Form>
      </Drawer>

      <Modal
        width={760}
        open={importOpen}
        title="导入接口"
        okText="知道了"
        cancelText="关闭"
        onOk={() => setImportOpen(false)}
        onCancel={() => setImportOpen(false)}
      >
        <Tabs
          items={[
            {
              key: 'file',
              label: '文件导入',
              children: (
                <Alert
                  type="info"
                  showIcon
                  message="OpenAPI/Swagger 文件解析尚未接入"
                  description="当前版本先保留导入入口。后续需要增加后端解析任务、导入预览和冲突处理。"
                />
              ),
            },
            {
              key: 'url',
              label: 'Swagger URL',
              children: (
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                  <Input placeholder="https://example.com/v3/api-docs" />
                  <Alert type="warning" showIcon message="URL 导入任务尚未启用，当前不会拉取远程文档。" />
                </Space>
              ),
            },
            {
              key: 'schedule',
              label: '定时导入',
              children: (
                <Alert
                  type="warning"
                  showIcon
                  message="定时导入依赖任务调度能力"
                  description="当前平台还没有导入任务和调度器，后续可通过 OpenSpec 单独扩展。"
                />
              ),
            },
          ]}
        />
      </Modal>

      <Drawer
        width={940}
        open={detailOpen}
        loading={loadingDetail}
        onClose={() => setDetailOpen(false)}
        title={detailCase ? `接口详情: ${detailCase.name}` : '接口详情'}
        extra={
          detailCase ? (
            <Space>
              <Button icon={<PlayCircleOutlined />} onClick={() => openRunModal(detailCase.id, detailCase.default_environment_id)}>
                调试
              </Button>
              <Button icon={<EditOutlined />} onClick={() => void openEdit(detailCase.id)}>
                编辑
              </Button>
            </Space>
          ) : null
        }
      >
        {detailCase ? (
          <Tabs
            items={[
              {
                key: 'doc',
                label: 'API 文档',
                children: (
                  <Space direction="vertical" size={16} style={{ width: '100%' }}>
                    <Descriptions
                      bordered
                      size="small"
                      column={2}
                      items={[
                        { key: 'id', label: '接口 ID', children: `#${detailCase.id}` },
                        { key: 'method', label: '请求方法', children: <Tag color={methodColor(detailCase.method)}>{detailCase.method}</Tag> },
                        { key: 'url', label: '接口路径', children: detailCase.url },
                        { key: 'module', label: '所属模块', children: '默认模块' },
                        { key: 'env', label: '默认环境', children: detailCase.default_environment?.name ?? '-' },
                        { key: 'updated', label: '更新时间', children: formatDateTime(detailCase.updated_at) },
                        { key: 'desc', label: '描述', children: detailCase.description ?? '-' },
                      ]}
                    />
                    <Alert type="info" showIcon message="响应定义和变更记录字段将在接口模型扩展后展示。" />
                  </Space>
                ),
              },
              {
                key: 'request',
                label: '请求配置',
                children: (
                  <Space direction="vertical" size={12} style={{ width: '100%' }}>
                    <Text strong>Query 参数</Text>
                    <pre className="code-block">{prettyPrint(detailCase.query_params)}</pre>
                    <Text strong>Headers</Text>
                    <pre className="code-block">{prettyPrint(detailCase.headers)}</pre>
                    <Text strong>Body</Text>
                    <pre className="code-block">{prettyPrint(detailCase.body_text ?? '')}</pre>
                  </Space>
                ),
              },
              {
                key: 'case',
                label: 'CASE',
                children: <Empty description="接口用例资产拆分后将在这里展示关联用例。" />,
              },
              {
                key: 'mock',
                label: 'MOCK',
                children: <Empty description="Mock 服务模型尚未接入。" />,
              },
              {
                key: 'history',
                label: '变更记录',
                children: <Empty description="变更记录需要审计模型支持。" />,
              },
            ]}
          />
        ) : (
          <Empty description="请选择接口" />
        )}
      </Drawer>
    </div>
  );
}
