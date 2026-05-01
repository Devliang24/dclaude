import {
  DeleteOutlined,
  DownOutlined,
  ImportOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  PlusOutlined,
  SaveOutlined,
  SearchOutlined,
  SendOutlined,
} from '@ant-design/icons';
import {
  Button,
  Empty,
  Form,
  Input,
  List,
  Modal,
  Popconfirm,
  Radio,
  Row,
  Col,
  Select,
  Space,
  Switch,
  Tabs,
  Tag,
  Typography,
  message,
} from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type {
  AssertionResult,
  DebugDraft,
  DebugExecutionResult,
  Environment,
  ApiTestCasePayload,
} from '../types';
import { prettyPrint } from '../utils';

const { TextArea } = Input;
const { Title, Text, Paragraph } = Typography;

const STORAGE_KEY = 'dclaude.debug.drafts';
const SPACE_STORAGE_KEY = 'dclaude.debug.space';
const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const DEBUG_SPACES = [
  { label: '默认空间', value: 'default' },
  { label: '接口测试空间', value: 'api-test' },
  { label: '回归验证空间', value: 'regression' },
];
const EMPTY_KEY_VALUE = { key: '', value: '', enabled: true };
const EMPTY_ASSERTION = { name: '', type: 'status_code', operator: 'equals', expression: null, expected: '' } as const;
const EMPTY_EXTRACTION = { name: '', source: 'jsonpath', expression: '', variable_name: '' } as const;

function createDraft(): DebugDraft {
  const now = new Date().toISOString();
  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    name: '新建请求',
    description: null,
    method: 'GET',
    protocol: 'https',
    url: '',
    body_mode: 'none',
    body_text: null,
    query_params: [],
    headers: [],
    default_environment_id: null,
    environment_id: null,
    execution_mode: 'server',
    assertions: [],
    extractions: [],
    updated_at: now,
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

function normalizeDraft(values: DebugDraft): DebugDraft {
  return {
    ...values,
    name: values.name.trim() || '未命名请求',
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
    updated_at: new Date().toISOString(),
  };
}

function buildRequestUrl(draft: DebugDraft): string {
  if (draft.url.startsWith('http://') || draft.url.startsWith('https://') || draft.url.startsWith('/')) {
    return draft.url;
  }
  return `${draft.protocol}://${draft.url}`;
}

function toCasePayload(draft: DebugDraft): ApiTestCasePayload {
  return {
    name: draft.name,
    description: draft.description,
    method: draft.method,
    url: buildRequestUrl(draft),
    body_mode: draft.body_mode,
    body_text: draft.body_text,
    query_params: draft.query_params,
    headers: draft.headers,
    default_environment_id: draft.environment_id,
    assertions: draft.assertions,
    extractions: draft.extractions,
  };
}

function tokenizeCurl(command: string): string[] {
  const matches = command.match(/"([^"\\]|\\.)*"|'([^'\\]|\\.)*'|\S+/g) ?? [];
  return matches.map((part) => {
    if ((part.startsWith('"') && part.endsWith('"')) || (part.startsWith("'") && part.endsWith("'"))) {
      return part.slice(1, -1);
    }
    return part;
  });
}

function parseCurl(command: string): Partial<DebugDraft> {
  const tokens = tokenizeCurl(command.replace(/\\\n/g, ' ')).filter((item) => item !== 'curl');
  const headers: DebugDraft['headers'] = [];
  let method = 'GET';
  let url = '';
  let body = '';

  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    const next = tokens[index + 1];
    if ((token === '-X' || token === '--request') && next) {
      method = next.toUpperCase();
      index += 1;
    } else if ((token === '-H' || token === '--header') && next) {
      const splitAt = next.indexOf(':');
      if (splitAt > -1) {
        headers.push({
          key: next.slice(0, splitAt).trim(),
          value: next.slice(splitAt + 1).trim(),
          enabled: true,
        });
      }
      index += 1;
    } else if (['-d', '--data', '--data-raw', '--data-binary'].includes(token) && next) {
      body = next;
      if (method === 'GET') {
        method = 'POST';
      }
      index += 1;
    } else if (!token.startsWith('-') && !url) {
      url = token;
    }
  }

  if (!url) {
    throw new Error('未识别到 cURL URL');
  }

  const protocol = url.startsWith('http://') ? 'http' : 'https';
  return {
    method,
    protocol,
    url,
    headers,
    body_mode: body ? 'raw' : 'none',
    body_text: body || null,
  };
}

function renderAssertionSummary(results: AssertionResult[]) {
  if (!results.length) {
    return <Empty description="未配置断言" />;
  }
  return (
    <List
      size="small"
      dataSource={results}
      renderItem={(item) => (
        <List.Item>
          <Space direction="vertical" size={2}>
            <Space>
              <Tag color={item.passed ? 'success' : 'error'}>{item.passed ? '通过' : '失败'}</Tag>
              <Text strong>{item.name}</Text>
            </Space>
            <Text type="secondary">{item.message}</Text>
          </Space>
        </List.Item>
      )}
    />
  );
}

function loadDrafts(): DebugDraft[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]') as DebugDraft[];
    return parsed.length ? parsed : [createDraft()];
  } catch {
    return [createDraft()];
  }
}

export function DebugPage() {
  const [form] = Form.useForm<DebugDraft>();
  const [drafts, setDrafts] = useState<DebugDraft[]>(() => loadDrafts());
  const [selectedId, setSelectedId] = useState<string>(() => drafts[0]?.id ?? createDraft().id);
  const [selectedSpaceId, setSelectedSpaceId] = useState(
    () => localStorage.getItem(SPACE_STORAGE_KEY) || DEBUG_SPACES[0].value,
  );
  const [environments, setEnvironments] = useState<Environment[]>([]);
  const [searchText, setSearchText] = useState('');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [result, setResult] = useState<DebugExecutionResult | null>(null);
  const [curlModalOpen, setCurlModalOpen] = useState(false);
  const [curlText, setCurlText] = useState('');

  const selectedDraft = drafts.find((item) => item.id === selectedId) ?? drafts[0];
  const filteredDrafts = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    return drafts.filter(
      (item) =>
        !normalized ||
        item.name.toLowerCase().includes(normalized) ||
        item.url.toLowerCase().includes(normalized) ||
        item.method.toLowerCase().includes(normalized),
    );
  }, [drafts, searchText]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
  }, [drafts]);

  useEffect(() => {
    localStorage.setItem(SPACE_STORAGE_KEY, selectedSpaceId);
  }, [selectedSpaceId]);

  useEffect(() => {
    void api.listEnvironments().then(setEnvironments).catch((error) => message.error((error as Error).message));
  }, []);

  useEffect(() => {
    if (selectedDraft) {
      form.setFieldsValue(selectedDraft);
    }
  }, [form, selectedDraft]);

  const persistCurrentDraft = async () => {
    const values = normalizeDraft(await form.validateFields());
    setDrafts((items) => items.map((item) => (item.id === values.id ? values : item)));
    return values;
  };

  const addDraft = () => {
    const next = createDraft();
    setDrafts((items) => [next, ...items]);
    setSelectedId(next.id);
    setResult(null);
  };

  const deleteDraft = (draftId: string) => {
    setDrafts((items) => {
      const remaining = items.filter((item) => item.id !== draftId);
      const nextItems = remaining.length ? remaining : [createDraft()];
      if (draftId === selectedId) {
        setSelectedId(nextItems[0].id);
      }
      return nextItems;
    });
    setResult(null);
  };

  const importCurl = () => {
    try {
      const parsed = parseCurl(curlText);
      const nextDraft = normalizeDraft({ ...selectedDraft, ...parsed });
      setDrafts((items) => items.map((item) => (item.id === selectedId ? nextDraft : item)));
      form.setFieldsValue(nextDraft);
      setCurlModalOpen(false);
      setCurlText('');
      message.success('cURL 已导入');
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const executeDraft = async () => {
    try {
      const draft = await persistCurrentDraft();
      if (draft.execution_mode !== 'server') {
        message.warning('本地执行需要 task-runner 支持，当前暂不可用');
        return;
      }
      setExecuting(true);
      const payload = {
        ...toCasePayload(draft),
        environment_id: draft.environment_id,
        execution_mode: draft.execution_mode,
      };
      const executed = await api.executeDebug(payload);
      setResult(executed);
      message.success('调试完成');
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setExecuting(false);
    }
  };

  const saveAsDefinition = async () => {
    try {
      const draft = await persistCurrentDraft();
      await api.createCase(toCasePayload(draft));
      message.success('已保存为接口定义');
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    }
  };

  return (
    <div className={`debug-workbench ${sidebarCollapsed ? 'collapsed' : ''}`}>
      <aside className="debug-sidebar">
        <div className="module-tree-header">
          <Text strong>调试请求</Text>
          <Space size={4}>
            <Button type="text" size="small" icon={<PlusOutlined />} onClick={addDraft} />
            <Button type="text" size="small" icon={<MenuFoldOutlined />} onClick={() => setSidebarCollapsed(true)} />
          </Space>
        </div>
        <Input
          size="small"
          allowClear
          prefix={<SearchOutlined />}
          placeholder="搜索请求"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
        />
        <List
          className="debug-draft-list"
          dataSource={filteredDrafts}
          locale={{ emptyText: '没有调试请求' }}
          renderItem={(item) => (
            <List.Item
              className={`debug-draft-item ${item.id === selectedId ? 'active' : ''}`}
              onClick={() => {
                setSelectedId(item.id);
                setResult(null);
              }}
              actions={[
                <Popconfirm key="delete" title="删除这个调试请求吗？" onConfirm={() => deleteDraft(item.id)}>
                  <Button type="text" size="small" danger icon={<DeleteOutlined />} />
                </Popconfirm>,
              ]}
            >
              <Space direction="vertical" size={2}>
                <Space>
                  <Tag color={methodColor(item.method)}>{item.method}</Tag>
                  <Text strong>{item.name}</Text>
                </Space>
                <Text type="secondary" className="path-text">
                  {item.url || '未设置 URL'}
                </Text>
              </Space>
            </List.Item>
          )}
        />
      </aside>

      {sidebarCollapsed && (
        <Button className="debug-sidebar-toggle" icon={<MenuUnfoldOutlined />} onClick={() => setSidebarCollapsed(false)} />
      )}

      <section className="debug-main">
        <div className="debug-toolbar">
          <Space className="debug-title-block" direction="vertical" size={8}>
            <Space size={8} wrap>
              <Text type="secondary">空间</Text>
              <Select
                className="space-selector"
                value={selectedSpaceId}
                options={DEBUG_SPACES}
                onChange={setSelectedSpaceId}
              />
            </Space>
            <Space direction="vertical" size={2}>
              <Title level={4}>接口调试</Title>
              <Text type="secondary">构造临时请求，执行验证后再保存为接口定义。</Text>
            </Space>
          </Space>
          <Space wrap>
            <Button icon={<ImportOutlined />} onClick={() => setCurlModalOpen(true)}>
              导入 cURL
            </Button>
            <Button icon={<SaveOutlined />} onClick={() => void saveAsDefinition()}>
              保存为接口
            </Button>
            <Button type="primary" icon={<SendOutlined />} loading={executing} onClick={() => void executeDraft()}>
              执行
            </Button>
          </Space>
        </div>

        <Form form={form} layout="vertical" className="debug-request-form">
          <Form.Item name="id" hidden>
            <Input />
          </Form.Item>
          <Form.Item name="updated_at" hidden>
            <Input />
          </Form.Item>
          <div className="request-line">
            <Form.Item name="method" rules={[{ required: true, message: '请选择方法' }]}>
              <Select options={HTTP_METHODS.map((method) => ({ label: method, value: method }))} style={{ width: 112 }} />
            </Form.Item>
            <Form.Item name="protocol">
              <Select
                options={[
                  { label: 'HTTP', value: 'http' },
                  { label: 'HTTPS', value: 'https' },
                ]}
                style={{ width: 108 }}
              />
            </Form.Item>
            <Form.Item name="url" rules={[{ required: true, message: '请输入请求 URL' }]}>
              <Input placeholder="api.example.com/users 或 /users/{{userId}}" />
            </Form.Item>
          </div>

          <Row gutter={12}>
            <Col xs={24} md={8}>
              <Form.Item label="请求名称" name="name" rules={[{ required: true, message: '请输入请求名称' }]}>
                <Input placeholder="新建请求" />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="执行环境" name="environment_id">
                <Select
                  allowClear
                  options={environments.map((item) => ({ label: item.name, value: item.id }))}
                  placeholder="可选，使用环境变量和基础地址"
                />
              </Form.Item>
            </Col>
            <Col xs={24} md={8}>
              <Form.Item label="执行模式" name="execution_mode">
                <Radio.Group>
                  <Radio.Button value="server">服务端执行</Radio.Button>
                  <Radio.Button value="local" disabled>
                    本地执行
                  </Radio.Button>
                </Radio.Group>
              </Form.Item>
            </Col>
          </Row>

          <Tabs
            items={[
              {
                key: 'query',
                label: 'Params',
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
                              <Input placeholder="Value" style={{ width: 320 }} />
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
                              <Input placeholder="Header 值" style={{ width: 320 }} />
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
                    <Form.Item label="Body 类型" name="body_mode">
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
                          <Text type="secondary">当前请求不发送 Body。</Text>
                        ) : (
                          <Form.Item label="请求体" name="body_text">
                            <TextArea rows={8} placeholder='{"id": "{{userId}}"}' />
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
                              <Col xs={24} md={6}>
                                <Form.Item {...field} label="名称" name={[field.name, 'name']}>
                                  <Input placeholder="状态码 200" />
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
                              <Col xs={24} md={4}>
                                <Form.Item {...field} label="期望值" name={[field.name, 'expected']}>
                                  <Input placeholder="200" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Button danger onClick={() => remove(field.name)}>
                              删除
                            </Button>
                          </div>
                        ))}
                      </Space>
                    )}
                  </Form.List>
                ),
              },
              {
                key: 'extract',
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
                                <Form.Item {...field} label="名称" name={[field.name, 'name']}>
                                  <Input placeholder="提取 token" />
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
                              <Col xs={24} md={7}>
                                <Form.Item {...field} label="表达式" name={[field.name, 'expression']}>
                                  <Input placeholder="$.data.token / x-request-id" />
                                </Form.Item>
                              </Col>
                              <Col xs={24} md={6}>
                                <Form.Item {...field} label="变量名" name={[field.name, 'variable_name']}>
                                  <Input placeholder="token" />
                                </Form.Item>
                              </Col>
                            </Row>
                            <Button danger onClick={() => remove(field.name)}>
                              删除
                            </Button>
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

        <section className="debug-response-panel">
          <div className="debug-response-header">
            <Space>
              <Text strong>响应结果</Text>
              {result && <Tag color={result.status === 'passed' ? 'success' : result.status === 'failed' ? 'error' : 'warning'}>{result.status}</Tag>}
              {result?.response_status && <Tag>HTTP {result.response_status}</Tag>}
              {result?.duration_ms !== null && result?.duration_ms !== undefined && <Tag>{result.duration_ms} ms</Tag>}
            </Space>
            {result?.error_message && <Text type="danger">{result.error_message}</Text>}
          </div>
          <Tabs
            items={[
              {
                key: 'body',
                label: '响应内容',
                children: result ? <Paragraph className="code-block">{prettyPrint(result.response_body ?? '')}</Paragraph> : <Empty description="执行后显示响应内容" />,
              },
              {
                key: 'headers',
                label: '响应头',
                children: result ? <Paragraph className="code-block">{prettyPrint(result.response_headers)}</Paragraph> : <Empty description="执行后显示响应头" />,
              },
              {
                key: 'request',
                label: '实际请求',
                children: result ? <Paragraph className="code-block">{prettyPrint(result.request_snapshot)}</Paragraph> : <Empty description="执行后显示实际请求" />,
              },
              {
                key: 'assertions',
                label: '断言',
                children: result ? renderAssertionSummary(result.assertion_results) : <Empty description="执行后显示断言结果" />,
              },
              {
                key: 'extract',
                label: '提取',
                children: result ? <Paragraph className="code-block">{prettyPrint(result.extracted_values)}</Paragraph> : <Empty description="执行后显示提取变量" />,
              },
              {
                key: 'console',
                label: '控制台',
                children: result ? <Paragraph className="code-block">{result.console.join('\n')}</Paragraph> : <Empty description="执行后显示控制台信息" />,
              },
            ]}
          />
        </section>
      </section>

      <Modal
        open={curlModalOpen}
        title="导入 cURL"
        okText="导入"
        onOk={importCurl}
        onCancel={() => setCurlModalOpen(false)}
      >
        <TextArea
          rows={8}
          value={curlText}
          onChange={(event) => setCurlText(event.target.value)}
          placeholder={`curl -X POST 'https://api.example.com/users' \\\n  -H 'Content-Type: application/json' \\\n  -d '{\"name\":\"Alice\"}'`}
        />
      </Modal>
    </div>
  );
}
