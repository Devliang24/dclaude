import {
  ApartmentOutlined,
  ClockCircleOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownOutlined,
  EditOutlined,
  ExportOutlined,
  FolderOpenOutlined,
  ImportOutlined,
  NodeIndexOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ReloadOutlined,
  SaveOutlined,
  SearchOutlined,
  ShareAltOutlined,
  SwapOutlined,
  UpOutlined,
} from '@ant-design/icons';
import {
  Alert,
  Button,
  Drawer,
  Dropdown,
  Empty,
  Form,
  Input,
  Modal,
  Popconfirm,
  Select,
  Space,
  Switch,
  Table,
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
import { ScenarioExecutionDetails } from '../components/ScenarioExecutionDetails';
import type {
  ApiScenario,
  ApiScenarioPayload,
  ApiScenarioSummary,
  ApiTestCaseSummary,
  Environment,
  ScenarioExecution,
} from '../types';
import { formatDateTime } from '../utils';

const { TextArea } = Input;
const { Title, Text } = Typography;

function createBlankScenario(): ApiScenarioPayload {
  return {
    name: '',
    description: null,
    default_environment_id: null,
    steps: [],
  };
}

function normalizeScenarioPayload(values: ApiScenarioPayload): ApiScenarioPayload {
  return {
    name: values.name.trim(),
    description: values.description?.trim() || null,
    default_environment_id: values.default_environment_id ?? null,
    steps: (values.steps || [])
      .filter((item) => item.case_id)
      .map((item) => ({
        case_id: item.case_id,
        name: item.name?.trim() || '',
        enabled: item.enabled,
        config: item.config || {},
      })),
  };
}

function renderScenarioStatus(status: ApiScenarioSummary['last_run_status'] | ScenarioExecution['status'] | null) {
  if (!status) return <Tag>未执行</Tag>;
  if (status === 'passed') return <Tag color="success">通过</Tag>;
  if (status === 'failed') return <Tag color="error">失败</Tag>;
  return <Tag color="warning">错误</Tag>;
}

function unsupported(action: string) {
  message.info(`${action} 涉及资源池、权限或文件处理，当前先保留入口，后续按 OpenSpec 单独扩展。`);
}

export function AutomationPage() {
  const [form] = Form.useForm();
  const [scenarios, setScenarios] = useState<ApiScenarioSummary[]>([]);
  const [cases, setCases] = useState<ApiTestCaseSummary[]>([]);
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [selectedScenarioId, setSelectedScenarioId] = useState<number | null>(null);
  const [selectedRowKeys, setSelectedRowKeys] = useState<Key[]>([]);
  const [moduleKey, setModuleKey] = useState('all');
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();
  const [runModalOpen, setRunModalOpen] = useState(false);
  const [runScenario, setRunScenario] = useState<ApiScenarioSummary | null>(null);
  const [runEnvironmentId, setRunEnvironmentId] = useState<number | null>(null);
  const [lastReport, setLastReport] = useState<ScenarioExecution | null>(null);
  const [reportDrawerOpen, setReportDrawerOpen] = useState(false);

  const filteredScenarios = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    return scenarios.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.name.toLowerCase().includes(normalized) ||
        (item.description ?? '').toLowerCase().includes(normalized) ||
        (item.default_environment?.name ?? '').toLowerCase().includes(normalized);
      const matchesStatus = !statusFilter || item.last_run_status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [scenarios, searchText, statusFilter]);

  const caseOptions = useMemo(
    () =>
      cases.map((item) => ({
        label: `${item.method} ${item.name} (${item.url})`,
        value: item.id,
      })),
    [cases],
  );

  const moduleTreeData = useMemo<DataNode[]>(
    () => [
      {
        key: 'all',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>全部场景</span>
            <Tag>{scenarios.length}</Tag>
          </Space>
        ),
      },
      {
        key: 'smoke',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>冒烟回归</span>
            <Tag>{scenarios.length}</Tag>
          </Space>
        ),
      },
      {
        key: 'ungrouped',
        title: (
          <Space>
            <FolderOpenOutlined />
            <span>未分组</span>
            <Tag>{scenarios.length}</Tag>
          </Space>
        ),
      },
    ],
    [scenarios.length],
  );

  const loadScenarios = async () => {
    setLoading(true);
    try {
      setScenarios(await api.listScenarios());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  const loadBaseData = async () => {
    try {
      const [caseItems, environmentItems] = await Promise.all([api.listCases(), api.listEnvironments()]);
      setCases(caseItems);
      setEnvironments(environmentItems);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  useEffect(() => {
    void loadScenarios();
    void loadBaseData();
  }, []);

  const openCreate = () => {
    setSelectedScenarioId(null);
    form.setFieldsValue(createBlankScenario());
    setEditorOpen(true);
  };

  const openEdit = async (scenarioId: number) => {
    setSelectedScenarioId(scenarioId);
    setEditorOpen(true);
    try {
      const detail: ApiScenario = await api.getScenario(scenarioId);
      form.setFieldsValue({
        name: detail.name,
        description: detail.description,
        default_environment_id: detail.default_environment_id,
        steps: detail.steps.map((step) => ({
          case_id: step.case_id ?? 0,
          name: step.name,
          enabled: step.enabled,
          config: step.config,
        })),
      });
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleSave = async () => {
    try {
      const values = normalizeScenarioPayload(await form.validateFields());
      if (!values.steps.length) {
        message.warning('请至少添加一个场景步骤');
        return;
      }

      setSaving(true);
      if (selectedScenarioId) {
        await api.updateScenario(selectedScenarioId, values);
        message.success('场景已更新');
      } else {
        await api.createScenario(values);
        message.success('场景已创建');
      }
      setEditorOpen(false);
      await loadScenarios();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDuplicate = async (scenarioId: number) => {
    try {
      await api.duplicateScenario(scenarioId);
      message.success('已复制场景');
      await loadScenarios();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleDelete = async (scenarioId: number) => {
    try {
      await api.deleteScenario(scenarioId);
      message.success('场景已删除');
      setSelectedRowKeys((keys) => keys.filter((key) => key !== scenarioId));
      await loadScenarios();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const handleBatchDelete = async () => {
    try {
      await Promise.all(selectedRowKeys.map((key) => api.deleteScenario(Number(key))));
      message.success('已删除选中场景');
      setSelectedRowKeys([]);
      await loadScenarios();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openRunModal = (scenario: ApiScenarioSummary) => {
    setRunScenario(scenario);
    setRunEnvironmentId(scenario.default_environment?.id ?? null);
    setRunModalOpen(true);
  };

  const handleExecute = async () => {
    if (!runScenario) return;
    setExecuting(true);
    try {
      const report = await api.executeScenario(runScenario.id, runEnvironmentId);
      setLastReport(report);
      setReportDrawerOpen(true);
      setRunModalOpen(false);
      message.success('场景执行完成');
      await loadScenarios();
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setExecuting(false);
    }
  };

  const addStepFromCase = (add: (defaultValue?: Partial<ApiScenarioPayload['steps'][number]>) => void) => {
    const firstCase = cases[0];
    if (!firstCase) {
      message.warning('请先在接口定义中创建接口');
      return;
    }
    add({ case_id: firstCase.id, name: firstCase.name, enabled: true, config: {} });
  };

  const columns: ColumnsType<ApiScenarioSummary> = [
    {
      title: 'ID',
      dataIndex: 'id',
      key: 'id',
      width: 72,
      render: (id: number) => `#${id}`,
    },
    {
      title: '场景名称',
      key: 'name',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Button type="link" className="table-link" onClick={() => void openEdit(record.id)}>
            {record.name}
          </Button>
          <Text type="secondary">{record.description || '暂无描述'}</Text>
        </Space>
      ),
    },
    { title: '步骤数', dataIndex: 'step_count', key: 'step_count', width: 90 },
    {
      title: '默认环境',
      key: 'environment',
      width: 140,
      render: (_, record) => record.default_environment?.name ?? '-',
    },
    {
      title: '最近状态',
      dataIndex: 'last_run_status',
      key: 'last_run_status',
      width: 110,
      render: renderScenarioStatus,
    },
    {
      title: '最近执行',
      dataIndex: 'last_run_at',
      key: 'last_run_at',
      width: 190,
      render: formatDateTime,
    },
    {
      title: '最近耗时',
      dataIndex: 'last_duration_ms',
      key: 'last_duration_ms',
      width: 110,
      render: (value: number | null) => (value ? `${value} ms` : '-'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      render: (_, record) => (
        <Space size={4}>
          <Button type="text" icon={<PlayCircleOutlined />} onClick={() => openRunModal(record)}>
            执行
          </Button>
          <Button type="text" icon={<EditOutlined />} onClick={() => void openEdit(record.id)}>
            编辑
          </Button>
          <Button type="text" icon={<CopyOutlined />} onClick={() => void handleDuplicate(record.id)}>
            复制
          </Button>
          <Button type="text" icon={<ClockCircleOutlined />} onClick={() => unsupported('定时任务')}>
            定时
          </Button>
          <Popconfirm title="确定删除这个场景吗？" onConfirm={() => void handleDelete(record.id)}>
            <Button type="text" danger icon={<DeleteOutlined />}>
              删除
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <div className="workbench-grid automation-workbench">
      <aside className="module-tree-panel">
        <div className="module-tree-header">
          <Text strong>场景模块</Text>
          <Button type="text" size="small" icon={<ReloadOutlined />} onClick={() => void loadScenarios()} />
        </div>
        <Input size="small" prefix={<SearchOutlined />} placeholder="搜索模块" />
        <Tree
          blockNode
          showLine
          selectedKeys={[moduleKey]}
          treeData={moduleTreeData}
          onSelect={(keys) => setModuleKey(String(keys[0] ?? 'all'))}
        />
        <Alert
          type="info"
          showIcon
          message="当前实现范围"
          description="已支持引用接口、启停步骤和服务端顺序执行；控制器、脚本、CSV 参数、导入导出作为后续能力入口保留。"
        />
      </aside>

      <section className="workspace-panel">
        <div className="panel-header">
          <Space direction="vertical" size={2}>
            <Title level={4}>接口自动化</Title>
            <Text type="secondary">按场景编排接口步骤，执行后生成场景报告。</Text>
          </Space>
          <Space wrap>
            <Button icon={<ImportOutlined />} onClick={() => unsupported('导入场景')}>
              导入
            </Button>
            <Button icon={<ExportOutlined />} onClick={() => unsupported('导出场景')}>
              导出
            </Button>
            <Button icon={<PlayCircleOutlined />} onClick={() => unsupported('本地执行')}>
              本地执行
            </Button>
            <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
              新建场景
            </Button>
          </Space>
        </div>

        <div className="toolbar-row">
          <Space wrap>
            <Input
              allowClear
              prefix={<SearchOutlined />}
              placeholder="搜索场景、描述或环境"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              style={{ width: 280 }}
            />
            <Select
              allowClear
              placeholder="执行状态"
              value={statusFilter}
              onChange={setStatusFilter}
              style={{ width: 140 }}
              options={[
                { label: '通过', value: 'passed' },
                { label: '失败', value: 'failed' },
                { label: '错误', value: 'error' },
              ]}
            />
            <Dropdown
              menu={{
                items: [
                  { key: 'loop', label: '循环控制器' },
                  { key: 'condition', label: '条件控制器' },
                  { key: 'once', label: '仅一次控制器' },
                  { key: 'script', label: '脚本操作' },
                  { key: 'wait', label: '等待时间' },
                ],
                onClick: ({ domEvent }) => {
                  domEvent.preventDefault();
                  unsupported('场景控制器');
                },
              }}
            >
              <Button icon={<NodeIndexOutlined />}>
                添加组件 <DownOutlined />
              </Button>
            </Dropdown>
            <Button icon={<ShareAltOutlined />} onClick={() => unsupported('分享场景')}>
              分享
            </Button>
            <Button icon={<ReloadOutlined />} onClick={() => void loadScenarios()}>
              刷新
            </Button>
          </Space>
          <Space>
            <Text type="secondary">共 {filteredScenarios.length} 个场景，已选 {selectedRowKeys.length} 项</Text>
            <Popconfirm title="确定删除选中场景吗？" onConfirm={() => void handleBatchDelete()}>
              <Button danger disabled={!selectedRowKeys.length}>
                批量删除
              </Button>
            </Popconfirm>
          </Space>
        </div>

        <Table
          className="compact-table"
          rowKey="id"
          loading={loading}
          columns={columns}
          dataSource={filteredScenarios}
          rowSelection={{ selectedRowKeys, onChange: setSelectedRowKeys }}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: <Empty description="还没有自动化场景" /> }}
        />
      </section>

      <Drawer
        forceRender
        width={980}
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={selectedScenarioId ? '编辑场景' : '新建场景'}
        extra={
          <Space>
            <Button icon={<PlayCircleOutlined />} disabled={!selectedScenarioId} onClick={() => {
              const scenario = scenarios.find((item) => item.id === selectedScenarioId);
              if (scenario) openRunModal(scenario);
            }}>
              服务端执行
            </Button>
            <Button type="primary" icon={<SaveOutlined />} loading={saving} onClick={() => void handleSave()}>
              保存
            </Button>
          </Space>
        }
      >
        <Form form={form} layout="vertical" className="drawer-form scenario-drawer">
          <Space direction="vertical" size={16} style={{ width: '100%' }}>
            <Alert
              type="info"
              showIcon
              message="场景步骤"
              description="当前支持从接口定义中导入系统请求并按顺序服务端执行；复制/引用模式、CSV 参数、前后置脚本和共享 Cookie 将在后续执行引擎中扩展。"
            />
            <Space size={12} wrap className="scenario-control-strip">
              <Button icon={<ApartmentOutlined />} onClick={() => unsupported('参数配置')}>
                参数
              </Button>
              <Button icon={<SwapOutlined />} onClick={() => unsupported('前后置操作')}>
                前/后置
              </Button>
              <Button icon={<NodeIndexOutlined />} onClick={() => unsupported('控制器')}>
                控制器
              </Button>
              <Button icon={<ImportOutlined />} onClick={() => unsupported('导入系统请求的复制/引用模式')}>
                导入系统请求
              </Button>
            </Space>

            <div className="scenario-base-grid">
              <Form.Item label="场景名称" name="name" rules={[{ required: true, message: '请输入场景名称' }]}>
                <Input placeholder="例如: 登录后查询订单" />
              </Form.Item>
              <Form.Item label="默认环境" name="default_environment_id">
                <Select
                  allowClear
                  placeholder="选择环境"
                  options={environments.map((item) => ({ label: item.name, value: item.id }))}
                />
              </Form.Item>
            </div>
            <Form.Item label="场景描述" name="description">
              <TextArea rows={3} placeholder="描述场景目标、覆盖范围或前置条件" />
            </Form.Item>

            <Form.List name="steps">
              {(fields, { add, remove, move }) => (
                <Space direction="vertical" size={12} style={{ width: '100%' }}>
                  <div className="scenario-step-toolbar">
                    <Space>
                      <Text strong>步骤编排</Text>
                      <Tag>{fields.length} 步</Tag>
                    </Space>
                    <Button icon={<PlusOutlined />} onClick={() => addStepFromCase(add)}>
                      添加步骤
                    </Button>
                  </div>

                  {!fields.length && <Empty description="点击添加步骤，从接口定义导入请求" />}

                  {fields.map((field, index) => (
                    <div className="scenario-step-card" key={field.key}>
                      <div className="scenario-step-index">{index + 1}</div>
                      <div className="scenario-step-fields">
                        <Form.Item
                          label="接口"
                          name={[field.name, 'case_id']}
                          rules={[{ required: true, message: '请选择接口' }]}
                        >
                          <Select
                            showSearch
                            placeholder="选择接口定义"
                            options={caseOptions}
                            optionFilterProp="label"
                            onChange={(caseId) => {
                              const selected = cases.find((item) => item.id === caseId);
                              if (selected && !form.getFieldValue(['steps', field.name, 'name'])) {
                                form.setFieldValue(['steps', field.name, 'name'], selected.name);
                              }
                            }}
                          />
                        </Form.Item>
                        <Form.Item label="步骤名称" name={[field.name, 'name']}>
                          <Input placeholder="默认使用接口名称" />
                        </Form.Item>
                      </div>
                      <div className="scenario-step-actions">
                        <Form.Item name={[field.name, 'enabled']} valuePropName="checked" initialValue>
                          <Switch checkedChildren="启用" unCheckedChildren="禁用" />
                        </Form.Item>
                        <Button icon={<UpOutlined />} disabled={index === 0} onClick={() => move(index, index - 1)} />
                        <Button
                          icon={<DownOutlined />}
                          disabled={index === fields.length - 1}
                          onClick={() => move(index, index + 1)}
                        />
                        <Button danger icon={<DeleteOutlined />} onClick={() => remove(field.name)} />
                      </div>
                    </div>
                  ))}
                </Space>
              )}
            </Form.List>
          </Space>
        </Form>
      </Drawer>

      <Modal
        title="服务端执行场景"
        open={runModalOpen}
        okText="执行"
        confirmLoading={executing}
        onOk={() => void handleExecute()}
        onCancel={() => setRunModalOpen(false)}
      >
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <Text>场景：{runScenario?.name}</Text>
          <Select
            allowClear
            placeholder="选择执行环境，不选则使用场景或步骤默认环境"
            value={runEnvironmentId}
            onChange={(value) => setRunEnvironmentId(value ?? null)}
            style={{ width: '100%' }}
            options={environments.map((item) => ({ label: item.name, value: item.id }))}
          />
          <Alert type="warning" showIcon message="本次执行使用服务端模式，本地 task_runner 模式暂未接入。" />
        </Space>
      </Modal>

      <Drawer
        width={980}
        open={reportDrawerOpen}
        onClose={() => setReportDrawerOpen(false)}
        title={lastReport ? `场景报告 #${lastReport.id}` : '场景报告'}
      >
        <ScenarioExecutionDetails execution={lastReport} />
      </Drawer>
    </div>
  );
}
