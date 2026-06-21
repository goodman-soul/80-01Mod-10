import { Outlet } from 'react-router-dom';
import { NavBar } from 'antd-mobile';
import { useNavigate, useLocation } from 'react-router-dom';

const TITLES: Record<string, string> = {
  '/h5/report': '处置报告',
  '/h5': '家属端',
};

export default function H5Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const title = TITLES[location.pathname] || '家属端';

  return (
    <div style={{ minHeight: '100vh', background: '#f5f5f5' }}>
      <NavBar onBack={() => navigate(-1)} style={{ background: '#fff', borderBottom: '1px solid #eee' }}>
        {title}
      </NavBar>
      <div style={{ padding: 12 }}>
        <Outlet />
      </div>
    </div>
  );
}
