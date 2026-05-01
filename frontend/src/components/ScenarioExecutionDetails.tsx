import { CheckCircleOutlined, CloseCircleOutlined, WarningOutlined } from '@ant-design/icons';
import { Button, Card, Descriptions, Drawer, Empty, Space, Table, Tabs, Tag, Typography, message } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import { useState } from 'react';
import { api } from '../api/client';
import type { Execution, ScenarioExecution, ScenarioStepResult } from '../types';
import { formatDateTime, prettyPrint, summarizeAssertions } from '../utils';
import { ExecutionDetails } from './ExecutionDetails';

const { Paragraph, Text } = Typography;

function renderRunStatus(status: ScenarioExecution['status'] | ScenarioStepResult['status']) {
  if (status === 'passed') {
    return <Tag icon={<CheckCircleOutlined />} color="success">通过</Tag>;
  }
  if (status === 'failed') {
    return <Tag icon={<CloseCircleOutlined />} color="error">失败</Tag>;
  }
  if (status === 'skipped') {
    return <Tag color="default">跳过</Tag>;
  }
  return <Tag icon={<WarningOutlined />} color="warning">错误</Tag>;
}

interface ScenarioExecutionDetailsProps {
  execution: ScenarioExecution | null;
}

export function ScenarioExecutionDetails({ execution }: ScenarioExecutionDetailsProps) {
  const [selectedExecution, setSelectedExecution] = useState<Execution | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);

  if (!execution) {
    return <Empty description="场景报告会显示在这里" />;
  }

  const openStepExecution = async (executionId: number) => {
    setLoadingDetail(true);
    setDetailOpen(true);
    try {
      setSelectedExecution(await api.getExecution(executionId));
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const columns: ColumnsType<ScenarioStepResult> = [
    {
      title: '步骤',
      key: 'step',
      render: (_, record) => (
        <Space direction="vertical" size={0}>
          <Text strong>{record.step_name}</Text>
          <Text type="secondary">{record.case ? `${record.case.method} ${record.case.url}` : '接口已删除'}</Text>
        </Space>
      ),
    },
    { title: '状态', dataIndex: 'status', key: 'status', width: 110, render: renderRunStatus },
    {
      title: '响应码',
      dataIndex: 'response_status',
      key: 'response_status',
      width: 90,
      render: (value: number | null) => value ?? '-',
    },
    {
      title: '耗时',
      dataIndex: 'duration_ms',
      key: 'duration_ms',
      width: 100,
      render: (value: number | null) => (value ? `${value} ms` : '-'),
    },
    {
      title: '断言',
      dataIndex: 'assertion_results',
      key: 'assertion_results',
      width: 130,
      render: summarizeAssertions,
    },
    {
      title: '详情',
      key: 'actions',
      width: 120,
      render: (_, record) => (
        <Button
          type="link"
          disabled={!record.execution_id}
          onClick={() => record.execution_id && void openStepExecution(record.execution_id)}
        >
          响应详情
        </Button>
      ),
    },
  ];

  return (
    <Space direction="vertical" size={16} style={{ width: '100%' }}>
      <Descriptions
        title="场景执行概览"
        bordered
        size="small"
        column={2}
        items={[
          { key: 'scenario', label: '场景', children: execution.scenario_name },
          { key: 'status', label: '状态', children: renderRunStatus(execution.status) },
          { key: 'environment', label: '环境', children: execution.environment?.name ?? '未指定' },
          { key: 'duration', label: '耗时', children: execution.duration_ms ? `${execution.duration_ms} ms` : '-' },
          { key: 'time', label: '执行时间', children: formatDateTime(execution.created_at) },
          {
            key: 'stats',
            label: '步骤统计',
            children: `共 ${execution.total_steps}，通过 ${execution.passed_steps}，失败 ${execution.failed_steps}，错误 ${execution.error_steps}，跳过 ${execution.skipped_steps}`,
          },
        ]}
      />

      <Tabs
        items={[
          {
            key: 'steps',
            label: '步骤结果',
            children: (
              <Table
                rowKey={(record) => `${record.order_index}-${record.step_id ?? record.step_name}`}
                size="small"
                columns={columns}
                dataSource={execution.step_results}
                pagination={false}
              />
            ),
          },
          {
            key: 'raw',
            label: '原始结果',
            children: (
              <Card size="small">
                <Paragraph className="code-block">{prettyPrint(execution.step_results)}</Paragraph>
              </Card>
            ),
          },
        ]}
      />

      <Drawer
        width={860}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={selectedExecution ? `步骤响应详情 #${selectedExecution.id}` : '步骤响应详情'}
        loading={loadingDetail}
      >
        <ExecutionDetails execution={selectedExecution} />
      </Drawer>
    </Space>
  );
}
