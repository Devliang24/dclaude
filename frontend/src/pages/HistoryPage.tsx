import { DownloadOutlined, ReloadOutlined, SearchOutlined, ShareAltOutlined } from '@ant-design/icons';
import { Button, Drawer, Input, Radio, Select, Space, Table, Tag, Typography, message } from 'antd';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { ExecutionDetails } from '../components/ExecutionDetails';
import { ScenarioExecutionDetails } from '../components/ScenarioExecutionDetails';
import type { Execution, ExecutionSummary, ScenarioExecution, ScenarioExecutionSummary } from '../types';
import { formatDateTime, summarizeAssertions } from '../utils';

const { Title, Text } = Typography;
type ReportType = 'case' | 'scenario';

function renderStatus(status: ExecutionSummary['status'] | ScenarioExecutionSummary['status']) {
  if (status === 'passed') return <Tag color="success">通过</Tag>;
  if (status === 'failed') return <Tag color="error">失败</Tag>;
  return <Tag color="warning">错误</Tag>;
}

function unsupported(action: string) {
  message.info(`${action} 涉及分享权限或文件导出服务，当前先保留入口，后续按 OpenSpec 单独扩展。`);
}

export function HistoryPage() {
  const [reportType, setReportType] = useState<ReportType>('case');
  const [caseItems, setCaseItems] = useState<ExecutionSummary[]>([]);
  const [scenarioItems, setScenarioItems] = useState<ScenarioExecutionSummary[]>([]);
  const [loadingCases, setLoadingCases] = useState(false);
  const [loadingScenarios, setLoadingScenarios] = useState(false);
  const [selectedExecution, setSelectedExecution] = useState<Execution | null>(null);
  const [selectedScenarioExecution, setSelectedScenarioExecution] = useState<ScenarioExecution | null>(null);
  const [caseDrawerOpen, setCaseDrawerOpen] = useState(false);
  const [scenarioDrawerOpen, setScenarioDrawerOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [statusFilter, setStatusFilter] = useState<string | undefined>();

  const filteredCaseItems = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    return caseItems.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.case.name.toLowerCase().includes(normalized) ||
        item.case.url.toLowerCase().includes(normalized) ||
        (item.environment?.name ?? '').toLowerCase().includes(normalized);
      const matchesStatus = !statusFilter || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [caseItems, searchText, statusFilter]);

  const filteredScenarioItems = useMemo(() => {
    const normalized = searchText.trim().toLowerCase();
    return scenarioItems.filter((item) => {
      const matchesSearch =
        !normalized ||
        item.scenario_name.toLowerCase().includes(normalized) ||
        (item.environment?.name ?? '').toLowerCase().includes(normalized);
      const matchesStatus = !statusFilter || item.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [scenarioItems, searchText, statusFilter]);

  const loadCaseExecutions = async () => {
    setLoadingCases(true);
    try {
      setCaseItems(await api.listExecutions());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingCases(false);
    }
  };

  const loadScenarioExecutions = async () => {
    setLoadingScenarios(true);
    try {
      setScenarioItems(await api.listScenarioExecutions());
    } catch (error) {
      message.error((error as Error).message);
    } finally {
      setLoadingScenarios(false);
    }
  };

  const loadActiveReports = async () => {
    if (reportType === 'case') {
      await loadCaseExecutions();
    } else {
      await loadScenarioExecutions();
    }
  };

  useEffect(() => {
    void loadCaseExecutions();
    void loadScenarioExecutions();
  }, []);

  const openExecution = async (id: number) => {
    try {
      const detail = await api.getExecution(id);
      setSelectedExecution(detail);
      setCaseDrawerOpen(true);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  const openScenarioExecution = async (id: number) => {
    try {
      const detail = await api.getScenarioExecution(id);
      setSelectedScenarioExecution(detail);
      setScenarioDrawerOpen(true);
    } catch (error) {
      message.error((error as Error).message);
    }
  };

  return (
    <section className="workspace-panel full-workspace">
      <div className="panel-header">
        <Space direction="vertical" size={2}>
          <Title level={4}>测试报告</Title>
          <Text type="secondary">查看用例报告和场景报告，点击报告或步骤可预览执行详情。</Text>
        </Space>
        <Space>
          <Button icon={<ShareAltOutlined />} onClick={() => unsupported('分享报告')}>
            分享
          </Button>
          <Button icon={<DownloadOutlined />} onClick={() => unsupported('导出报告')}>
            导出
          </Button>
          <Button icon={<ReloadOutlined />} onClick={() => void loadActiveReports()}>
            刷新
          </Button>
        </Space>
      </div>

      <div className="toolbar-row">
        <Space wrap>
          <Radio.Group
            value={reportType}
            onChange={(event) => setReportType(event.target.value)}
            optionType="button"
            buttonStyle="solid"
            options={[
              { label: `用例报告 (${filteredCaseItems.length})`, value: 'case' },
              { label: `场景报告 (${filteredScenarioItems.length})`, value: 'scenario' },
            ]}
          />
          <Input
            allowClear
            prefix={<SearchOutlined />}
            placeholder={reportType === 'case' ? '搜索接口、路径或环境' : '搜索场景或环境'}
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            style={{ width: 300 }}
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
        </Space>
        <Text type="secondary">
          共 {reportType === 'case' ? filteredCaseItems.length : filteredScenarioItems.length} 条记录
        </Text>
      </div>

      {reportType === 'case' && (
        <Table
          className="compact-table clickable-table"
          rowKey="id"
          loading={loadingCases}
          dataSource={filteredCaseItems}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          onRow={(record) => ({
            onClick: () => void openExecution(record.id),
          })}
          columns={[
            { title: '执行时间', dataIndex: 'created_at', key: 'created_at', render: formatDateTime },
            { title: '接口', key: 'case', render: (_, record) => record.case.name },
            { title: '请求路径', key: 'url', render: (_, record) => record.case.url },
            { title: '环境', key: 'environment', render: (_, record) => record.environment?.name ?? '未指定' },
            { title: '状态', dataIndex: 'status', key: 'status', render: renderStatus },
            {
              title: '响应码',
              dataIndex: 'response_status',
              key: 'response_status',
              render: (value: number | null) => value ?? '-',
            },
            {
              title: '耗时',
              dataIndex: 'duration_ms',
              key: 'duration_ms',
              render: (value: number | null) => (value ? `${value} ms` : '-'),
            },
            { title: '断言', key: 'assertions', render: (_, record) => summarizeAssertions(record.assertion_results) },
          ]}
        />
      )}

      {reportType === 'scenario' && (
        <Table
          className="compact-table clickable-table"
          rowKey="id"
          loading={loadingScenarios}
          dataSource={filteredScenarioItems}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          onRow={(record) => ({
            onClick: () => void openScenarioExecution(record.id),
          })}
          columns={[
            { title: '执行时间', dataIndex: 'created_at', key: 'created_at', render: formatDateTime },
            { title: '场景', dataIndex: 'scenario_name', key: 'scenario_name' },
            { title: '环境', key: 'environment', render: (_, record) => record.environment?.name ?? '未指定' },
            { title: '状态', dataIndex: 'status', key: 'status', render: renderStatus },
            {
              title: '步骤统计',
              key: 'steps',
              render: (_, record) =>
                `${record.passed_steps}/${record.total_steps} 通过，失败 ${record.failed_steps}，错误 ${record.error_steps}，跳过 ${record.skipped_steps}`,
            },
            {
              title: '耗时',
              dataIndex: 'duration_ms',
              key: 'duration_ms',
              render: (value: number | null) => (value ? `${value} ms` : '-'),
            },
          ]}
        />
      )}

      <Drawer
        width={860}
        open={caseDrawerOpen}
        onClose={() => setCaseDrawerOpen(false)}
        title={selectedExecution ? `用例报告 #${selectedExecution.id}` : '用例报告'}
      >
        <ExecutionDetails execution={selectedExecution} />
      </Drawer>

      <Drawer
        width={980}
        open={scenarioDrawerOpen}
        onClose={() => setScenarioDrawerOpen(false)}
        title={selectedScenarioExecution ? `场景报告 #${selectedScenarioExecution.id}` : '场景报告'}
      >
        <ScenarioExecutionDetails execution={selectedScenarioExecution} />
      </Drawer>
    </section>
  );
}
