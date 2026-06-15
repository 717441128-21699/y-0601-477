import { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  ChevronRight,
  Search,
  Bell,
  RefreshCw,
  User,
  LogOut,
  X,
  Check,
  Clock,
  AlertCircle,
  CreditCard,
  ChevronDown,
} from 'lucide-react';
import { useAuthStore, useNotificationStore, useDataStore } from '@/store';
import { ROLE_LABELS } from '@/utils/constants';
import { Notification } from '@/types';

const pageTitleMap: Record<string, string> = {
  '/': '首页看板',
  '/reimbursement/new': '报销申请',
  '/reimbursement/list': '我的报销',
  '/reimbursement': '报销详情',
  '/approval': '审批中心',
  '/payment': '财务支付',
  '/reports': '报表分析',
  '/budget': '预算管理',
  '/notifications': '通知中心',
};

const breadcrumbMap: Record<string, string[]> = {
  '/': ['首页看板'],
  '/reimbursement/new': ['报销管理', '新建报销'],
  '/reimbursement/list': ['报销管理', '我的报销'],
  '/approval': ['工作中心', '审批中心'],
  '/payment': ['工作中心', '财务支付'],
  '/reports': ['数据分析', '报表分析'],
  '/budget': ['系统管理', '预算管理'],
  '/notifications': ['个人中心', '通知中心'],
};

function getPageTitle(pathname: string): string {
  if (pathname.startsWith('/reimbursement/') && pathname !== '/reimbursement/new' && pathname !== '/reimbursement/list') {
    return '报销详情';
  }
  return pageTitleMap[pathname] || '页面';
}

function getBreadcrumbs(pathname: string): string[] {
  if (pathname.startsWith('/reimbursement/') && pathname !== '/reimbursement/new' && pathname !== '/reimbursement/list') {
    return ['报销管理', '报销详情'];
  }
  return breadcrumbMap[pathname] || ['页面'];
}

function getNotificationIcon(type: Notification['type']) {
  switch (type) {
    case 'approval':
      return <Clock className="w-4 h-4 text-warning-500" />;
    case 'payment':
      return <CreditCard className="w-4 h-4 text-success-500" />;
    case 'warning':
      return <AlertCircle className="w-4 h-4 text-danger-500" />;
    default:
      return <Bell className="w-4 h-4 text-primary-500" />;
  }
}

export default function Header() {
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser, logout } = useAuthStore();
  const { departments, refreshData } = useDataStore();
  const { notifications, unreadCount, fetchNotifications, markAsRead, markAllAsRead } = useNotificationStore();

  const [autoRefresh, setAutoRefresh] = useState(true);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const pageTitle = getPageTitle(location.pathname);
  const breadcrumbs = getBreadcrumbs(location.pathname);
  const department = departments.find((d) => d.id === currentUser?.departmentId);

  useEffect(() => {
    if (currentUser) {
      fetchNotifications(currentUser.id);
    }
  }, [currentUser, fetchNotifications]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(() => {
      setIsRefreshing(true);
      refreshData();
      setTimeout(() => setIsRefreshing(false), 800);
    }, 5000);
    return () => clearInterval(interval);
  }, [autoRefresh, refreshData]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (notificationRef.current && !notificationRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleManualRefresh = () => {
    setIsRefreshing(true);
    refreshData();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleNotificationClick = (notif: Notification) => {
    markAsRead(notif.id);
    setShowNotifications(false);
    if (notif.relatedId) {
      if (notif.type === 'approval') {
        navigate(`/reimbursement/${notif.relatedId}`);
      } else if (notif.relatedId.startsWith('reimb-')) {
        navigate(`/reimbursement/${notif.relatedId}`);
      } else if (notif.relatedId.startsWith('dept-') && currentUser?.role === 'ceo') {
        navigate('/budget');
      }
    }
  };

  const currentNotifications = currentUser
    ? notifications
        .filter((n) => {
          if (currentUser.role === 'ceo') return true;
          if (currentUser.role === 'finance') return n.userId === currentUser.id || n.type === 'payment' || n.type === 'warning';
          if (currentUser.role === 'supervisor') return n.userId === currentUser.id || n.type === 'approval';
          return n.userId === currentUser.id;
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 8)
    : [];

  return (
    <header className="h-20 bg-white/80 backdrop-blur-md border-b border-surface-200 sticky top-0 z-30 flex items-center px-8">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        <nav className="flex items-center gap-2 text-sm">
          {breadcrumbs.map((crumb, idx) => (
            <div key={idx} className="flex items-center gap-2">
              {idx > 0 && <ChevronRight className="w-4 h-4 text-surface-400" />}
              <span
                className={`${
                  idx === breadcrumbs.length - 1
                    ? 'text-primary-700 font-semibold'
                    : 'text-surface-500'
                }`}
              >
                {crumb}
              </span>
            </div>
          ))}
        </nav>
        <div className="w-px h-8 bg-surface-200 mx-4 shrink-0" />
        <h2 className="text-xl font-bold text-primary-700 font-display tracking-tight truncate">
          {pageTitle}
        </h2>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="flex items-center gap-3 px-4 py-2 rounded-xl bg-surface-50 border border-surface-200">
          <button
            onClick={handleManualRefresh}
            className="p-1.5 rounded-lg hover:bg-white transition-colors"
            title="手动刷新"
          >
            <RefreshCw className={`w-4 h-4 text-surface-500 ${isRefreshing ? 'animate-spin text-accent-500' : ''}`} />
          </button>
          <div className="h-4 w-px bg-surface-300" />
          <span className="text-xs text-surface-500 whitespace-nowrap">5秒自动刷新</span>
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`relative w-10 h-5 rounded-full transition-colors duration-300 ${
              autoRefresh ? 'bg-accent-500' : 'bg-surface-300'
            }`}
          >
            <span
              className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-300 ${
                autoRefresh ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="搜索报销单、发票..."
            className="w-64 h-10 pl-10 pr-4 rounded-xl bg-surface-50 border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-accent-500/30 focus:border-accent-500 transition-all placeholder:text-surface-400"
          />
        </div>

        <div className="relative" ref={notificationRef}>
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="relative p-2.5 rounded-xl bg-surface-50 border border-surface-200 hover:bg-white hover:border-accent-500/30 transition-all"
          >
            <Bell className="w-5 h-5 text-surface-600" />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-danger-500 text-white text-[10px] font-bold flex items-center justify-center shadow-glow-danger">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 top-full mt-3 w-96 bg-white rounded-2xl shadow-card-hover border border-surface-200 overflow-hidden animate-fade-in">
              <div className="flex items-center justify-between px-5 py-4 border-b border-surface-100 bg-surface-50/50">
                <div>
                  <h3 className="font-bold text-primary-700">通知中心</h3>
                  <p className="text-xs text-surface-500 mt-0.5">
                    {unreadCount > 0 ? `您有 ${unreadCount} 条未读消息` : '暂无未读消息'}
                  </p>
                </div>
                {unreadCount > 0 && currentUser && (
                  <button
                    onClick={() => markAllAsRead(currentUser.id)}
                    className="text-xs text-accent-600 hover:text-accent-700 font-medium flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-accent-500/10 transition-colors"
                  >
                    <Check className="w-3.5 h-3.5" />
                    全部已读
                  </button>
                )}
              </div>
              <div className="max-h-[420px] overflow-y-auto">
                {currentNotifications.length > 0 ? (
                  <div className="divide-y divide-surface-100">
                    {currentNotifications.map((notif) => (
                      <button
                        key={notif.id}
                        onClick={() => handleNotificationClick(notif)}
                        className={`w-full text-left px-5 py-3.5 hover:bg-surface-50 transition-colors ${
                          !notif.isRead ? 'bg-accent-500/5' : ''
                        }`}
                      >
                        <div className="flex gap-3">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                            !notif.isRead ? 'bg-accent-500/15' : 'bg-surface-100'
                          }`}>
                            {getNotificationIcon(notif.type)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2">
                              <p className={`text-sm font-medium truncate ${
                                !notif.isRead ? 'text-primary-700' : 'text-surface-700'
                              }`}>
                                {notif.title}
                              </p>
                              {!notif.isRead && (
                                <span className="w-2 h-2 rounded-full bg-accent-500 shrink-0 mt-1.5" />
                              )}
                            </div>
                            <p className="text-xs text-surface-500 mt-1 line-clamp-2">
                              {notif.content}
                            </p>
                            <p className="text-[11px] text-surface-400 mt-1.5 font-mono">
                              {new Date(notif.createdAt).toLocaleString('zh-CN', {
                                month: '2-digit',
                                day: '2-digit',
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </p>
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="py-12 text-center">
                    <Bell className="w-12 h-12 text-surface-300 mx-auto mb-3" />
                    <p className="text-sm text-surface-500">暂无通知消息</p>
                  </div>
                )}
              </div>
              <Link
                to="/notifications"
                onClick={() => setShowNotifications(false)}
                className="block text-center py-3 text-sm font-medium text-accent-600 hover:text-accent-700 hover:bg-accent-500/5 border-t border-surface-100 transition-colors"
              >
                查看全部通知
              </Link>
            </div>
          )}
        </div>

        <div className="relative" ref={userMenuRef}>
          <button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-3 p-1.5 pr-3 rounded-xl bg-surface-50 border border-surface-200 hover:bg-white hover:border-accent-500/30 transition-all"
          >
            {currentUser?.avatar ? (
              <img
                src={currentUser.avatar}
                alt={currentUser.name}
                className="w-9 h-9 rounded-lg object-cover"
              />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-gradient-accent flex items-center justify-center">
                <User className="w-5 h-5 text-primary-700" />
              </div>
            )}
            <div className="text-left hidden lg:block">
              <p className="text-sm font-semibold text-primary-700 leading-tight">
                {currentUser?.name}
              </p>
              <p className="text-xs text-surface-500 leading-tight">
                {currentUser && ROLE_LABELS[currentUser.role]}
              </p>
            </div>
            <ChevronDown className={`w-4 h-4 text-surface-500 transition-transform ${showUserMenu ? 'rotate-180' : ''}`} />
          </button>

          {showUserMenu && (
            <div className="absolute right-0 top-full mt-3 w-64 bg-white rounded-2xl shadow-card-hover border border-surface-200 overflow-hidden animate-fade-in">
              <div className="px-5 py-4 bg-gradient-to-br from-primary-50 to-accent-500/10 border-b border-surface-100">
                <div className="flex items-center gap-3">
                  {currentUser?.avatar ? (
                    <img
                      src={currentUser.avatar}
                      alt={currentUser.name}
                      className="w-12 h-12 rounded-xl border-2 border-white shadow object-cover"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-gradient-accent flex items-center justify-center border-2 border-white shadow">
                      <User className="w-6 h-6 text-primary-700" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-primary-700 truncate">{currentUser?.name}</p>
                    <p className="text-xs text-accent-600 font-medium mt-0.5">
                      {currentUser && ROLE_LABELS[currentUser.role]}
                    </p>
                  </div>
                </div>
                {department && (
                  <div className="mt-3 flex items-center gap-2 px-3 py-2 rounded-lg bg-white/70">
                    <div className="w-2 h-2 rounded-full bg-accent-500" />
                    <span className="text-xs text-surface-600">{department.name}</span>
                  </div>
                )}
                {currentUser?.email && (
                  <p className="text-xs text-surface-500 mt-2 truncate">{currentUser.email}</p>
                )}
              </div>
              <div className="py-2">
                <button
                  onClick={() => {
                    setShowUserMenu(false);
                    navigate('/notifications');
                  }}
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-sm text-surface-700 hover:bg-surface-50 hover:text-primary-700 transition-colors"
                >
                  <Bell className="w-4 h-4" />
                  <span>通知中心</span>
                </button>
              </div>
              <div className="border-t border-surface-100 py-2">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-5 py-2.5 text-sm text-danger-600 hover:bg-danger-500/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>退出登录</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <X className="hidden" />
      </div>
    </header>
  );
}
