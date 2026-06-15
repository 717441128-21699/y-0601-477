import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  CheckSquare,
  Square,
  Trash2,
  CheckCheck,
  Clock,
  FileCheck,
  CreditCard,
  AlertTriangle,
  Settings,
  Inbox,
  X,
  CheckSquare as CheckSquareIcon,
  ChevronRight,
  Search,
} from 'lucide-react';
import type { Notification } from '@/types';
import { useDataStore, useAuthStore, useNotificationStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatHoursAgo, formatDateTime } from '@/utils/formatters';
import Button from '@/components/common/Button';
import Badge from '@/components/common/Badge';
import EmptyState from '@/components/common/EmptyState';
import Modal from '@/components/common/Modal';

type FilterType = 'all' | 'approval' | 'payment' | 'warning' | 'system';

interface TypeConfig {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  color: string;
  bgColor: string;
  borderColor: string;
}

const typeConfigs: Record<Exclude<FilterType, 'all'>, TypeConfig> = {
  approval: {
    icon: FileCheck,
    label: '审批通知',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
  },
  payment: {
    icon: CreditCard,
    label: '支付通知',
    color: 'text-emerald-600',
    bgColor: 'bg-emerald-50',
    borderColor: 'border-emerald-200',
  },
  warning: {
    icon: AlertTriangle,
    label: '预算预警',
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
  },
  system: {
    icon: Settings,
    label: '系统消息',
    color: 'text-violet-600',
    bgColor: 'bg-violet-50',
    borderColor: 'border-violet-200',
  },
};

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { users, departments } = useDataStore();
  const { currentUser } = useAuthStore();
  const { notifications, markAsRead, markAllAsRead } = useNotificationStore();

  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState({ open: false, ids: [] as string[] });
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());

  const myNotifications = useMemo(() => {
    if (!currentUser) return [];
    return notifications.filter((n) => {
      if (currentUser.role === 'ceo') return true;
      if (currentUser.role === 'finance') {
        return n.userId === currentUser.id || n.type === 'payment' || n.type === 'warning';
      }
      if (currentUser.role === 'supervisor') {
        return n.userId === currentUser.id || n.type === 'approval';
      }
      return n.userId === currentUser.id;
    });
  }, [notifications, currentUser]);

  const filteredNotifications = useMemo(() => {
    return myNotifications.filter((n) => {
      if (activeFilter !== 'all' && n.type !== activeFilter) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q)
        );
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [myNotifications, activeFilter, searchQuery]);

  const stats = useMemo(() => {
    const unread = myNotifications.filter((n) => !n.isRead).length;
    const byType: Record<string, number> = {
      approval: 0,
      payment: 0,
      warning: 0,
      system: 0,
    };
    myNotifications.forEach((n) => {
      if (byType[n.type] !== undefined) byType[n.type]++;
    });
    return { total: myNotifications.length, unread, byType };
  }, [myNotifications]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === filteredNotifications.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredNotifications.map((n) => n.id)));
    }
  };

  const handleMarkAsRead = (ids: string[]) => {
    ids.forEach((id) => markAsRead(id));
    setSelectedIds(new Set());
  };

  const handleMarkAllAsRead = () => {
    if (currentUser) {
      markAllAsRead(currentUser.id);
    }
    setSelectedIds(new Set());
  };

  const handleDeleteSelected = () => {
    setSelectedIds(new Set());
    setDeleteConfirm({ open: false, ids: [] });
  };

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleNotificationClick = (n: Notification) => {
    if (!n.isRead) {
      markAsRead(n.id);
    }
    
    if (n.type === 'system') {
      toggleExpand(n.id);
    } else if (n.type === 'warning') {
      navigate('/budget');
    } else if (n.relatedId) {
      navigate(`/reimbursement/${n.relatedId}`);
    }
  };

  const filters: { key: FilterType; label: string; count: number }[] = [
    { key: 'all', label: '全部', count: stats.total },
    { key: 'approval', label: '审批通知', count: stats.byType.approval },
    { key: 'payment', label: '支付通知', count: stats.byType.payment },
    { key: 'warning', label: '预算预警', count: stats.byType.warning },
    { key: 'system', label: '系统消息', count: stats.byType.system },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6">
      <div className="mx-auto max-w-[1200px] space-y-6">
        <header className="rounded-3xl bg-white/80 backdrop-blur-sm border border-gray-100 px-8 py-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="relative">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-500 shadow-lg shadow-indigo-500/20">
                  <Bell className="h-7 w-7 text-white" />
                </div>
                {stats.unread > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-red-500 px-1.5 text-xs font-bold text-white shadow-md shadow-red-500/30 animate-pulse">
                    {stats.unread > 99 ? '99+' : stats.unread}
                  </span>
                )}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">通知中心</h1>
                <p className="mt-1 text-sm text-gray-500">
                  共 {stats.total} 条消息，{' '}
                  <span className="font-medium text-red-500">{stats.unread} 条未读</span>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索通知..."
                  className="pl-9 pr-8 py-2 rounded-xl border border-surface-200 text-sm w-56 focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400 bg-white"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <Button
                variant="outline"
                size="md"
                icon={<CheckCheck className="w-4 h-4" />}
                onClick={handleMarkAllAsRead}
                disabled={stats.unread === 0}
              >
                全部标记已读
              </Button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 md:grid-cols-5 gap-3">
            {filters.map((f) => {
              const isActive = activeFilter === f.key;
              const cfg = f.key !== 'all' ? typeConfigs[f.key] : null;
              const Icon = cfg?.icon || Inbox;
              return (
                <button
                  key={f.key}
                  onClick={() => setActiveFilter(f.key)}
                  className={cn(
                    'flex items-center gap-3 p-4 rounded-2xl border-2 transition-all',
                    isActive
                      ? 'bg-white shadow-md border-primary-300 scale-[1.02]'
                      : 'bg-surface-50/50 border-transparent hover:bg-white hover:border-surface-200'
                  )}
                >
                  <div
                    className={cn(
                      'flex w-10 h-10 items-center justify-center rounded-xl',
                      cfg?.bgColor || 'bg-primary-50'
                    )}
                  >
                    <Icon className={cn('w-5 h-5', cfg?.color || 'text-primary-600')} />
                  </div>
                  <div className="text-left min-w-0 flex-1">
                    <p
                      className={cn(
                        'text-sm font-medium',
                        isActive ? 'text-primary-700' : 'text-gray-700'
                      )}
                    >
                      {f.label}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={cn(
                          'text-xs font-bold',
                          f.key === 'all' && stats.unread > 0 ? 'text-red-500' : 'text-gray-500'
                        )}
                      >
                        {f.count} 条
                      </span>
                      {f.key === 'all' && stats.unread > 0 && (
                        <span className="inline-flex items-center justify-center min-w-[18px] h-4 px-1 rounded-full bg-red-100 text-red-600 text-[10px] font-bold">
                          {stats.unread}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </header>

        <section className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSelectAll}
                className="inline-flex items-center gap-2 text-sm font-medium text-surface-700 hover:text-primary-600 transition-colors"
              >
                {selectedIds.size === filteredNotifications.length &&
                filteredNotifications.length > 0 ? (
                  <CheckSquare className="w-5 h-5 text-primary-600" fill="currentColor" />
                ) : (
                  <Square className="w-5 h-5" />
                )}
                全选 ({filteredNotifications.length})
              </button>
              {selectedIds.size > 0 && (
                <div className="flex items-center gap-2 animate-fade-in">
                  <Badge text={`已选 ${selectedIds.size} 条`} variant="primary" />
                </div>
              )}
            </div>

            {selectedIds.size > 0 && (
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  icon={<CheckCheck className="w-4 h-4" />}
                  onClick={() => handleMarkAsRead(Array.from(selectedIds))}
                >
                  标记已读
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  icon={<Trash2 className="w-4 h-4" />}
                  onClick={() =>
                    setDeleteConfirm({ open: true, ids: Array.from(selectedIds) })
                  }
                >
                  删除
                </Button>
              </div>
            )}
          </div>

          {filteredNotifications.length === 0 ? (
            <EmptyState
              variant="default"
              icon={<Inbox className="w-12 h-12" />}
              title={searchQuery ? '未找到匹配的通知' : '暂无通知消息'}
              description={
                searchQuery
                  ? '尝试调整搜索关键词或清除筛选条件'
                  : '您的所有操作通知都会显示在这里'
              }
              action={
                searchQuery
                  ? { label: '清除搜索', onClick: () => setSearchQuery('') }
                  : undefined
              }
            />
          ) : (
            <div className="divide-y divide-surface-100">
              {filteredNotifications.map((n, idx) => {
                const cfg = typeConfigs[n.type] || typeConfigs.system;
                const Icon = cfg.icon;
                const isSelected = selectedIds.has(n.id);

                return (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n)}
                    className={cn(
                      'group relative px-6 py-5 transition-all cursor-pointer',
                      !n.isRead && 'bg-blue-50/40',
                      isSelected && 'bg-primary-50/60',
                      'hover:bg-surface-50'
                    )}
                  >
                    {!n.isRead && (
                      <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 via-indigo-500 to-purple-500 rounded-r-full" />
                    )}

                    <div className="flex items-start gap-4">
                      <div className="pt-0.5 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleSelect(n.id);
                          }}
                          className="p-1 text-surface-400 hover:text-primary-600 transition-colors opacity-0 group-hover:opacity-100"
                        >
                          {isSelected ? (
                            <CheckSquareIcon className="w-5 h-5 text-primary-600" fill="currentColor" />
                          ) : (
                            <Square className="w-5 h-5" />
                          )}
                        </button>
                      </div>

                      <div
                        className={cn(
                          'shrink-0 flex w-11 h-11 items-center justify-center rounded-xl',
                          cfg.bgColor,
                          'border',
                          cfg.borderColor,
                          !n.isRead && 'ring-2 ring-offset-2',
                          !n.isRead &&
                            (n.type === 'approval'
                              ? 'ring-blue-200'
                              : n.type === 'payment'
                              ? 'ring-emerald-200'
                              : n.type === 'warning'
                              ? 'ring-amber-200'
                              : 'ring-violet-200')
                        )}
                      >
                        <Icon className={cn('w-5 h-5', cfg.color)} />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-4 flex-wrap">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                              <h3
                                className={cn(
                                  'text-base font-semibold',
                                  !n.isRead ? 'text-gray-900' : 'text-gray-700'
                                )}
                              >
                                {n.title}
                              </h3>
                              {!n.isRead && (
                                <span className="inline-flex w-2 h-2 rounded-full bg-blue-500 shadow-sm shadow-blue-500/50 animate-pulse" />
                              )}
                              <Badge
                                text={cfg.label}
                                variant={
                                  n.type === 'payment'
                                    ? 'success'
                                    : n.type === 'warning'
                                    ? 'warning'
                                    : n.type === 'approval'
                                    ? 'primary'
                                    : 'info'
                                }
                                className="!text-[10px] !py-0.5 !px-2"
                              />
                            </div>
                            <p
                              className={cn(
                                'text-sm leading-relaxed line-clamp-2',
                                !n.isRead ? 'text-gray-600' : 'text-gray-500'
                              )}
                            >
                              {n.content}
                            </p>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="flex items-center gap-1 text-xs text-gray-400">
                              <Clock className="w-3.5 h-3.5" />
                              {formatHoursAgo(n.createdAt)}
                            </div>
                            {n.type === 'system' ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!n.isRead) {
                                    markAsRead(n.id);
                                  }
                                  toggleExpand(n.id);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-violet-600 bg-violet-50 hover:bg-violet-100 transition-colors"
                              >
                                {expandedIds.has(n.id) ? '收起' : '展开'}
                                <ChevronRight className={cn('w-3.5 h-3.5 transition-transform', expandedIds.has(n.id) && 'rotate-90')} />
                              </button>
                            ) : n.type === 'warning' ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!n.isRead) {
                                    markAsRead(n.id);
                                  }
                                  navigate('/budget');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-amber-600 bg-amber-50 hover:bg-amber-100 transition-colors"
                              >
                                查看预算
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            ) : n.relatedId ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!n.isRead) {
                                    markAsRead(n.id);
                                  }
                                  navigate(`/reimbursement/${n.relatedId}`);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-primary-600 bg-primary-50 hover:bg-primary-100 transition-colors"
                              >
                                查看详情
                                <ChevronRight className="w-3.5 h-3.5" />
                              </button>
                            ) : null}
                          </div>
                        </div>

                        <div className="mt-2 text-[11px] text-gray-400">
                          {formatDateTime(n.createdAt)}
                        </div>

                        {n.type === 'system' && expandedIds.has(n.id) && (
                          <div className="mt-4 pt-4 border-t border-dashed border-gray-200 animate-fade-in">
                            <div className="rounded-2xl bg-gradient-to-br from-violet-50/80 to-blue-50/60 p-4 border border-violet-100">
                              <div className="flex items-start gap-3">
                                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100">
                                  <Settings className="w-4 h-4 text-violet-600" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-semibold text-gray-800 mb-1">
                                    {n.title}
                                  </p>
                                  <p className="text-sm text-gray-600 leading-relaxed">
                                    {n.content}
                                  </p>
                                  <div className="mt-3 pt-3 border-t border-violet-100/60">
                                    <p className="text-xs text-gray-500">
                                      系统通知 · 自动发送
                                    </p>
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {filteredNotifications.length > 20 && (
            <div className="px-6 py-4 border-t border-surface-100 bg-surface-50/50 flex items-center justify-center">
              <Button variant="outline" size="md">
                加载更多
              </Button>
            </div>
          )}
        </section>
      </div>

      <Modal
        open={deleteConfirm.open}
        onClose={() => setDeleteConfirm({ open: false, ids: [] })}
        title="确认删除"
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => setDeleteConfirm({ open: false, ids: [] })}
            >
              取消
            </Button>
            <Button variant="danger" size="md" icon={<Trash2 className="w-4 h-4" />} onClick={handleDeleteSelected}>
              确认删除
            </Button>
          </>
        }
      >
        <div className="flex items-start gap-4">
          <div className="flex w-12 h-12 shrink-0 items-center justify-center rounded-2xl bg-red-50">
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>
          <div>
            <p className="text-base font-semibold text-gray-900 mb-1">
              确定要删除选中的 {deleteConfirm.ids.length} 条通知吗？
            </p>
            <p className="text-sm text-gray-500 leading-relaxed">
              此操作无法撤销，删除后的通知将无法恢复。建议先将重要通知标记为已读而非删除。
            </p>
          </div>
        </div>
      </Modal>
    </div>
  );
}
