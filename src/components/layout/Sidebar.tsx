import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FilePlus,
  FileText,
  ClipboardCheck,
  CreditCard,
  BarChart3,
  Wallet,
  Bell,
  Receipt,
  TrendingUp,
  LogOut,
} from 'lucide-react';
import { useAuthStore, useDataStore } from '@/store';
import { UserRole } from '@/types';
import { ROLE_LABELS } from '@/utils/constants';

interface MenuItem {
  path: string;
  label: string;
  icon: React.ElementType;
  roles?: UserRole[];
}

const menuItems: MenuItem[] = [
  { path: '/', label: '首页看板', icon: LayoutDashboard },
  { path: '/reimbursement/new', label: '报销申请', icon: FilePlus },
  { path: '/reimbursement/list', label: '我的报销', icon: FileText },
  { path: '/approval', label: '审批中心', icon: ClipboardCheck, roles: ['supervisor', 'finance', 'ceo'] },
  { path: '/payment', label: '财务支付', icon: CreditCard, roles: ['finance', 'ceo'] },
  { path: '/reports', label: '报表分析', icon: BarChart3, roles: ['supervisor', 'finance', 'ceo'] },
  { path: '/budget', label: '预算管理', icon: Wallet, roles: ['ceo'] },
  { path: '/notifications', label: '通知中心', icon: Bell },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const { departments } = useDataStore();

  const department = departments.find((d) => d.id === currentUser?.departmentId);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const visibleMenuItems = menuItems.filter(
    (item) => !item.roles || (currentUser && item.roles.includes(currentUser.role))
  );

  return (
    <aside className="w-64 h-screen bg-gradient-primary flex flex-col fixed left-0 top-0 z-40 shadow-xl">
      <div className="h-20 flex items-center px-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-accent flex items-center justify-center shadow-glow-accent">
            <Receipt className="w-6 h-6 text-primary-700" />
          </div>
          <div>
            <h1 className="text-white font-bold text-xl font-display tracking-tight">智报销 Pro</h1>
            <p className="text-accent-400/80 text-xs mt-0.5">企业智能报销平台</p>
          </div>
        </div>
      </div>

      <nav className="flex-1 py-6 px-3 overflow-y-auto">
        <div className="space-y-1">
          {visibleMenuItems.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.path === '/'}
              className={({ isActive }) =>
                `group relative flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? 'bg-white/10 text-accent-400 shadow-inner'
                    : 'text-white/70 hover:text-white hover:bg-white/5'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-accent-500 rounded-r-full shadow-glow-accent" />
                  )}
                  <item.icon className={`w-5 h-5 transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-105'}`} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="p-4 border-t border-white/10">
        {currentUser && (
          <div className="bg-white/5 rounded-xl p-4 backdrop-blur-sm">
            <div className="flex items-center gap-3 mb-3">
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-11 h-11 rounded-full border-2 border-accent-500/40 object-cover"
              />
              <div className="flex-1 min-w-0">
                <p className="text-white font-semibold text-sm truncate">{currentUser.name}</p>
                <p className="text-accent-400/80 text-xs truncate">
                  {ROLE_LABELS[currentUser.role]}
                </p>
              </div>
            </div>
            {department && (
              <div className="flex items-center gap-2 mb-3 px-2 py-1.5 rounded-lg bg-white/5">
                <TrendingUp className="w-3.5 h-3.5 text-accent-400/70 shrink-0" />
                <span className="text-white/60 text-xs truncate">{department.name}</span>
              </div>
            )}
            <button
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/5 text-white/70 hover:bg-danger-500/20 hover:text-danger-400 transition-all duration-200 text-sm font-medium"
            >
              <LogOut className="w-4 h-4" />
              <span>退出登录</span>
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
