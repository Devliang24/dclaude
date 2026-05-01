import { CheckCircleOutlined, CloseCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { Card, Descriptions, Empty, List, Space, Table, Tabs, Tag, Typography } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import type { AssertionResult, Execution } from '../types';
import { formatDateTime, prettyPrint, summarizeAssertions } from '../utils';

const { Paragraph, Text } = Typography;

function renderStatus(status: Execution['status']) {
  if (status === 'passed') {
    return <Tag icon={<CheckCircleOutlined />} color="success">通过</Tag>;
  }
  if (status === 'failed') {
    return <Tag icon={<CloseCircleOutlined />} color="error">失败</Tag>;
  }
  return <Tag icon={<WarningOutlined />} color="warning">错误</Tag>;
}

const columns: ColumnsType<AssertionResult> = [
  {
    title: '断言',
    dataIndex: 'name',
    key: 'name',
  },
  {
    title: '结果',
    key: 'passed',
    render: (_, record) =>
      record.passed ? <Tag color="success">通过</Tag> : <Tag color="error">失败</Tag>,
  },
  {
    title: '期望',
    dataIndex: 'expected',
    key: 'expected',
  },
  {
    title: '实际值',
    dataIndex: 'actual',
    key: 'actual',
    render: (value: string | null) => value ?? '-',
  },
  {
    title: '说明',
    dataIndex: 'message',
    key: 'message',
  },
];

interface ExecutionDetailsProps {
  execution: Execution | null;
}

export function ExecutionDetails({ execution }: ExecutionDetailsProps) {
  if (!execution) {
    return <Empty description="执行结果会显示在这里" />;
  }

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Descriptions
        title="执行概览"
        bordered
        size="small"
        column={2}
        items={[
          { key: 'case', label: '用例', children: execution.case.name },
          { key: 'status', label: '状态', children: renderStatus(execution.status) },
          { key: 'environment', label: '环境', children: execution.environment?.name ?? '未指定' },
          { key: 'responseStatus', label: '响应码', children: execution.response_status ?? '-' },
          { key: 'duration', label: '耗时', children: execution.duration_ms ? `${execution.duration_ms} ms` : '-' },
          { key: 'time', label: '执行时间', children: formatDateTime(execution.created_at) },
          { key: 'assertions', label: '断言', children: summarizeAssertions(execution.assertion_results) },
          { key: 'error', label: '错误', children: execution.error_message ?? '-' },
        ]}
      />

      <Tabs
        items={[
          {
            key: 'response',
            label: '响应',
            children: (
              <Space direction="vertical" size={16} style={{ width: '100%' }}>
                <Card size="small" title="Headers">
                  <Paragraph className="code-block">{prettyPrint(execution.response_headers)}</Paragraph>
                </Card>
                <Card size="small" title="Body">
                  <Paragraph className="code-block">{prettyPrint(execution.response_body ?? '')}</Paragraph>
                </Card>
              </Space>
            ),
          },
          {
            key: 'request',
            label: '请求快照',
            children: (
              <Card size="small">
                <Paragraph className="code-block">{prettyPrint(execution.request_snapshot)}</Paragraph>
              </Card>
            ),
          },
          {
            key: 'assertions',
            label: '断言结果',
            children: (
              <Table
                size="small"
                rowKey={(record) => `${record.name}-${record.expected}`}
                columns={columns}
                dataSource={execution.assertion_results}
                pagination={false}
              />
            ),
          },
          {
            key: 'extract',
            label: '提取变量',
            children: (
              <List
                size="small"
                dataSource={Object.entries(execution.extracted_values)}
                locale={{ emptyText: '没有提取到变量' }}
                renderItem={([key, value]) => (
                  <List.Item>
                    <Space direction="vertical" size={0}>
                      <Text strong>{key}</Text>
                      <Text code>{prettyPrint(value)}</Text>
                    </Space>
                  </List.Item>
                )}
              />
            ),
          },
        ]}
      />
    </Space>
  );
}
