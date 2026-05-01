import { DeleteOutlined, EditOutlined, PlusOutlined, ReloadOutlined, SearchOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Popconfirm, Space, Table, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import type { Environment, EnvironmentPayload } from '../types';
import { formatDateTime } from '../utils';

const { Title, Text } = Typography;

function normalizeEnvironment(values: EnvironmentPayload): EnvironmentPayload {
  return {
    name: values.name.trim(),
    base_url: values.base_url?.trim() || null,
    variables: (values.variables || []).filter((item) => item.key.trim()),
  };
}

export function EnvironmentsPage() {
  const [form] = Form.useForm<EnvironmentPayload>();
  const [items, setItems] = useState<Environment[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Environment | null>(null);
  const [searchText, setSearchText] = useState('');

  const filteredItems = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    if (!normalized) {
      return items;
    }
    return items.filter(
      (item) =>
        item.name.toLowerCase().includes(normalized) ||
        (item.base_url ?? '').toLowerCase().includes(normalized) ||
        item.variables.some((variable) => variable.key.toLowerCase().includes(normalized)),
    );
  }, [items, searchText]);

  const loadEnvironments = async () => {
    setLoading(true);
    try {
      setItems(await api.listEnvironments());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadEnvironments();
  }, []);

  const openCreate = () => {
    setEditing(null);
    form.setFieldsValue({ name: '', base_url: null, variables: [] });
    setOpen(true);
  };

  const openEdit = (environment: Environment) => {
    setEditing(environment);
    form.setFieldsValue({
      name: environment.name,
      base_url: environment.base_url,
      variables: environment.variables.length ? environment.variables : [{ key: '', value: '' }],
    });
    setOpen(true);
  };

  const handleSubmit = async () => {
    try {
      const values = normalizeEnvironment(await form.validateFields());
      setSubmitting(true);
      if (editing) {
        await api.updateEnvironment(editing.id, values);
        message.success('环境已更新');
      } else {
        await api.createEnvironment(values);
        message.success('环境已创建');
      }
      setOpen(false);
      await loadEnvironments();
    } catch (error) {
      if (error instanceof Error) {
        message.error(error.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (environment: Environment) => {
    try {
      await api.deleteEnvironment(environment.id);
      message.success('环境已删除');
      await loadEnvironments();
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  return (
    <section className="workspace-panel full-workspace">
      <div className="panel-header">
        <Space direction="vertical" size={2}>
          <Title level={4}>环境配置</Title>
          <Text type="secondary">维护基础地址和变量，用于执行时替换 {'{{variable}}'}。</Text>
        </Space>
        <Space wrap>
          <Button icon={<ReloadOutlined />} onClick={() => void loadEnvironments()}>
            刷新
          </Button>
          <Button icon={<PlusOutlined />} type="primary" onClick={openCreate}>
            新建环境
          </Button>
        </Space>
      </div>

      <div className="toolbar-row">
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="搜索环境名称、基础地址或变量"
          value={searchText}
          onChange={(event) => setSearchText(event.target.value)}
          style={{ width: 320 }}
        />
        <Text type="secondary">共 {filteredItems.length} 个环境</Text>
      </div>

      <Table
        className="compact-table"
        rowKey="id"
        loading={loading}
        dataSource={filteredItems}
        pagination={false}
        columns={[
          { title: '环境名称', dataIndex: 'name', key: 'name' },
          { title: '基础地址', dataIndex: 'base_url', key: 'base_url', render: (value: string | null) => value ?? '-' },
          { title: '变量数', key: 'variables', render: (_, record) => record.variables.length },
          { title: '更新时间', dataIndex: 'updated_at', key: 'updated_at', render: formatDateTime },
          {
            title: '操作',
            key: 'actions',
            width: 180,
            render: (_, record) => (
              <Space size={4}>
                <Button type="text" icon={<EditOutlined />} onClick={() => openEdit(record)}>
                  编辑
                </Button>
                <Popconfirm title="确定删除这个环境吗？" onConfirm={() => void handleDelete(record)}>
                  <Button type="text" danger icon={<DeleteOutlined />}>
                    删除
                  </Button>
                </Popconfirm>
              </Space>
            ),
          },
        ]}
      />

      <Modal
        destroyOnHidden
        forceRender
        open={open}
        title={editing ? `编辑环境: ${editing.name}` : '新建环境'}
        width={760}
        confirmLoading={submitting}
        onCancel={() => setOpen(false)}
        onOk={() => void handleSubmit()}
      >
        <Form form={form} layout="vertical">
          <Form.Item label="环境名称" name="name" rules={[{ required: true, message: '请输入环境名称' }]}>
            <Input placeholder="例如: QA / Staging / Production" />
          </Form.Item>
          <Form.Item label="基础地址" name="base_url">
            <Input placeholder="https://api.example.com" />
          </Form.Item>

          <Form.List name="variables">
            {(fields, { add, remove }) => (
              <Space direction="vertical" size={12} style={{ width: '100%' }}>
                <Space style={{ width: '100%', justifyContent: 'space-between' }}>
                  <Text strong>环境变量</Text>
                  <Button onClick={() => add({ key: '', value: '' })}>新增变量</Button>
                </Space>
                {fields.map((field) => (
                  <Space key={field.key} align="baseline" style={{ display: 'flex' }}>
                    <Form.Item
                      {...field}
                      name={[field.name, 'key']}
                      rules={[{ required: true, message: '请输入变量名' }]}
                    >
                      <Input placeholder="变量名" />
                    </Form.Item>
                    <Form.Item {...field} name={[field.name, 'value']}>
                      <Input placeholder="变量值" style={{ width: 360 }} />
                    </Form.Item>
                    <Button danger onClick={() => remove(field.name)}>
                      删除
                    </Button>
                  </Space>
                ))}
              </Space>
            )}
          </Form.List>
        </Form>
      </Modal>
    </section>
  );
}
