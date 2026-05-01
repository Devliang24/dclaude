import {
  ApiOutlined,
  BranchesOutlined,
  BugOutlined,
  HistoryOutlined,
} from '@ant-design/icons';
import { Layout, Menu } from 'antd';
import { Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { CasesPage } from './pages/CasesPage';
import { AutomationPage } from './pages/AutomationPage';
import { DebugPage } from './pages/DebugPage';
import { EnvironmentsPage } from './pages/EnvironmentsPage';
import { HistoryPage } from './pages/HistoryPage';

const { Header, Sider, Content } = Layout;

const primaryMenuItems = [
  { key: 'api-test', label: '接口测试', icon: <ApiOutlined /> },
];

const subMenuItems = [
  { key: '/debug', label: '调试', icon: <BugOutlined /> },
  { key: '/cases', label: '定义', icon: <ApiOutlined /> },
  { key: '/automation', label: '场景', icon: <BranchesOutlined /> },
  { key: '/history', label: '报告', icon: <HistoryOutlined /> },
];

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const selectedSubKey = subMenuItems.find((item) => location.pathname.startsWith(item.key))?.key ?? '/debug';

  return (
    <Layout className="app-shell">
      <Sider breakpoint="lg" collapsedWidth={0} className="app-sider">
        <div className="brand-block">
          <div className="brand-mark">D</div>
        </div>
        <Menu
          mode="inline"
          theme="dark"
          selectedKeys={['api-test']}
          items={primaryMenuItems}
          onClick={() => navigate('/debug')}
        />
      </Sider>
      <Layout>
        <Header className="app-header">
          <Menu
            className="top-subnav"
            mode="horizontal"
            selectedKeys={[selectedSubKey]}
            items={subMenuItems}
            onClick={({ key }) => navigate(key)}
          />
        </Header>
        <Content className="app-content">
          <Routes>
            <Route path="/" element={<DebugPage />} />
            <Route path="/debug" element={<DebugPage />} />
            <Route path="/cases" element={<CasesPage />} />
            <Route path="/automation" element={<AutomationPage />} />
            <Route path="/environments" element={<EnvironmentsPage />} />
            <Route path="/history" element={<HistoryPage />} />
          </Routes>
        </Content>
      </Layout>
    </Layout>
  );
}
