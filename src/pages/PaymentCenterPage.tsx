import { useState, useMemo } from 'react';
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Users,
  FileText,
  Bell,
  Send,
  Search,
  Filter,
  ChevronDown,
  CheckSquare,
  Square,
  MoreHorizontal,
  Eye,
  Zap,
  Calendar,
  Building2,
  History,
} from 'lucide-react';
import type { Reimbursement, PaymentRecord, User, Department } from '@/types';
import { useDataStore, useAuthStore, useNotificationStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDateTime, formatHoursAgo } from '@/utils/formatters';
import { PAYMENT_TIMEOUT_HOURS } from '@/utils/constants';
import StatCard from '@/components/common/StatCard';
import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal';
import DataTable, { type TableColumn } from '@/components/common/DataTable';
import PieChart from '@/components/charts/PieChart';
import Badge from '@/components/common/Badge';
import EmptyState from '@/components/common/EmptyState';

type TabKey = 'pending' | 'paid' | 'reminder';

interface PaymentModalState {
  open: boolean;
  reimbursements: Reimbursement[];
}

interface ReminderRecord {
  id: string;
  reimbursementId: string;
  content: string;
  createdAt: string;
  operatorId: string;
}

const PAYMENT_METHODS = [
  { key: '银行转账', icon: '🏦', color: 'bg-blue-50 text-blue-700 border-blue-200' },
  { key: '支付宝', icon: '💰', color: 'bg-sky-50 text-sky-700 border-sky-200' },
  { key: '微信', icon: '💚', color: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  { key: '现金', icon: '💵', color: 'bg-amber-50 text-amber-700 border-amber-200' },
];

const mockReminderRecords: ReminderRecord[] = [
  { id: 'rem-001', reimbursementId: 'reimb-003', content: '系统自动催办通知', createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), operatorId: 'system' },
  { id: 'rem-002', reimbursementId: 'reimb-003', content: '财务人员手动催办', createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000).toISOString(), operatorId: 'user-004' },
];

function getRemainingHours(dueDate: string): number {
  const due = new Date(dueDate).getTime();
  const now = Date.now();
  return Math.ceil((due - now) / (1000 * 60 * 60));
}

function getWaitHours(createdAt: string): number {
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  return Math.floor((now - created) / (1000 * 60 * 60));
}

export default function PaymentCenterPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const { reimbursements, users, departments, notifications, processPayment } = useDataStore();
  const { currentUser } = useAuthStore();
  const { addNotification } = useNotificationStore();

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [paymentModal, setPaymentModal] = useState<PaymentModalState>({ open: false, reimbursements: [] });
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS[0].key);
  const [paymentRemark, setPaymentRemark] = useState('');

  const [paidDateFrom, setPaidDateFrom] = useState('');
  const [paidDateTo, setPaidDateTo] = useState('');
  const [paidMethodFilter, setPaidMethodFilter] = useState('');
  const [paidPayerFilter, setPaidPayerFilter] = useState('');
  const [detailModal, setDetailModal] = useState<{ open: boolean; reimbursement: Reimbursement | null }>({ open: false, reimbursement: null });
  const [reminderHistory, setReminderHistory] = useState<ReminderRecord[]>(mockReminderRecords);
  const [reminderCounts, setReminderCounts] = useState<Record<string, number>>({ 'reimb-003': 2 });

  const pendingReimbursements = useMemo(() => {
    return reimbursements.filter(
      (r) => r.status === 'approved' && r.paymentRecord?.status === 'pending'
    );
  }, [reimbursements]);

  const summaryStats = useMemo(() => {
    const pendingCount = pendingReimbursements.length;
    const pendingAmount = pendingReimbursements.reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0);
    const overtimeCount = pendingReimbursements.filter(
      (r) => r.paymentRecord && getRemainingHours(r.paymentRecord.dueDate) < 0
    ).length;
    const todayPaid = reimbursements.filter((r) => {
      if (!r.paymentRecord?.paidAt) return false;
      const paidDate = new Date(r.paymentRecord.paidAt);
      const today = new Date();
      return (
        r.paymentRecord.status === 'paid' &&
        paidDate.getFullYear() === today.getFullYear() &&
        paidDate.getMonth() === today.getMonth() &&
        paidDate.getDate() === today.getDate()
      );
    }).length;
    return { pendingCount, pendingAmount, overtimeCount, todayPaid };
  }, [pendingReimbursements, reimbursements]);

  const overdueReimbursements = useMemo(() => {
    return pendingReimbursements.filter((r) => {
      if (!r.paymentRecord) return false;
      return getWaitHours(r.paymentRecord.createdAt) > PAYMENT_TIMEOUT_HOURS;
    });
  }, [pendingReimbursements]);

  const paidReimbursements = useMemo(() => {
    return reimbursements.filter((r) => r.paymentRecord?.status === 'paid');
  }, [reimbursements]);

  const filteredPaid = useMemo(() => {
    return paidReimbursements.filter((r) => {
      if (paidMethodFilter && r.paymentRecord?.paymentMethod !== paidMethodFilter) return false;
      if (paidPayerFilter && r.paymentRecord?.payerId !== paidPayerFilter) return false;
      if (paidDateFrom && r.paymentRecord?.paidAt) {
        if (new Date(r.paymentRecord.paidAt) < new Date(paidDateFrom)) return false;
      }
      if (paidDateTo && r.paymentRecord?.paidAt) {
        const to = new Date(paidDateTo);
        to.setHours(23, 59, 59);
        if (new Date(r.paymentRecord.paidAt) > to) return false;
      }
      return true;
    });
  }, [paidReimbursements, paidDateFrom, paidDateTo, paidMethodFilter, paidPayerFilter]);

  const paymentMethodChartData = useMemo(() => {
    const map = new Map<string, number>();
    paidReimbursements.forEach((r) => {
      const m = r.paymentRecord?.paymentMethod || '未知';
      map.set(m, (map.get(m) || 0) + (r.paymentRecord?.amount || 0));
    });
    return Array.from(map.entries()).map(([label, value]) => ({ label, value }));
  }, [paidReimbursements]);

  const getUserName = (id?: string) => users.find((u) => u.id === id)?.name || '-';
  const getDeptName = (id?: string) => departments.find((d) => d.id === id)?.name || '-';

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === pendingReimbursements.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(pendingReimbursements.map((r) => r.id)));
    }
  };

  const openPaymentModal = (reimbs: Reimbursement[]) => {
    setPaymentModal({ open: true, reimbursements: reimbs });
  };

  const confirmPayment = async () => {
    if (!currentUser || paymentModal.reimbursements.length === 0) return;

    const results: { success: boolean; id: string; message: string }[] = [];
    
    for (const reimb of paymentModal.reimbursements) {
      const result = processPayment(
        reimb.id,
        currentUser.id,
        paymentMethod,
        paymentRemark
      );
      results.push({
        success: result.success,
        id: reimb.id,
        message: result.message,
      });

      const historyEntry: ReminderRecord = {
        id: `rem-paid-${Date.now()}-${reimb.id}`,
        reimbursementId: reimb.id,
        content: `已完成支付，支付方式：${paymentMethod}${paymentRemark ? `，备注：${paymentRemark}` : ''}`,
        createdAt: new Date().toISOString(),
        operatorId: currentUser.id,
      };
      setReminderHistory((prev) => [historyEntry, ...prev]);
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    setPaymentModal({ open: false, reimbursements: [] });
    setSelectedIds(new Set());
    setPaymentRemark('');

    if (failCount === 0) {
      alert(`成功完成 ${successCount} 笔支付！`);
    } else {
      alert(`支付完成：成功 ${successCount} 笔，失败 ${failCount} 笔`);
    }
  };

  const handleGenerateReminder = () => {
    const now = new Date().toISOString();
    const newRecords: ReminderRecord[] = overdueReimbursements.map((r) => ({
      id: `rem-${Date.now()}-${r.id}`,
      reimbursementId: r.id,
      content: `一键催办：${getUserName(r.applicantId)}的「${r.title}」已等待超过${PAYMENT_TIMEOUT_HOURS}小时`,
      createdAt: now,
      operatorId: currentUser?.id || '',
    }));
    setReminderHistory((prev) => [...newRecords, ...prev]);
    setReminderCounts((prev) => {
      const next = { ...prev };
      overdueReimbursements.forEach((r) => {
        next[r.id] = (next[r.id] || 0) + 1;
      });
      return next;
    });
  };

  const pendingColumns: TableColumn<Reimbursement & { _remaining: number; _isOverdue: boolean }>[] = [
    {
      key: 'select',
      title: '',
      width: 50,
      align: 'center',
      render: (row) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleSelect(row.id);
          }}
          className="p-1 text-surface-500 hover:text-primary-600 transition-colors"
        >
          {selectedIds.has(row.id) ? (
            <CheckSquare className="w-5 h-5 text-primary-600" fill="currentColor" />
          ) : (
            <Square className="w-5 h-5" />
          )}
        </button>
      ),
    },
    {
      key: 'id',
      title: '单号',
      sortable: true,
      render: (row) => <span className="font-mono text-xs text-surface-600">{row.id.toUpperCase()}</span>,
    },
    {
      key: 'applicant',
      title: '申请人',
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 text-white flex items-center justify-center text-xs font-semibold">
            {getUserName(row.applicantId).charAt(0)}
          </div>
          <span className="font-medium text-surface-800">{getUserName(row.applicantId)}</span>
        </div>
      ),
    },
    {
      key: 'department',
      title: '部门',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-surface-600">
          <Building2 className="w-3.5 h-3.5" />
          {getDeptName(row.departmentId)}
        </span>
      ),
    },
    {
      key: 'amount',
      title: '金额',
      sortable: true,
      align: 'right',
      render: (row) => (
        <span className="font-bold font-number text-surface-900">
          {formatCurrency(row.paymentRecord?.amount || 0)}
        </span>
      ),
    },
    {
      key: 'approvedAt',
      title: '审批完成时间',
      sortable: true,
      render: (row) => (
        <span className="text-sm text-surface-600">{formatDateTime(row.updatedAt)}</span>
      ),
    },
    {
      key: 'dueDate',
      title: '预计支付截止',
      sortable: true,
      render: (row) => (
        <span className="text-sm text-surface-600">
          {formatDateTime(row.paymentRecord?.dueDate || '')}
        </span>
      ),
    },
    {
      key: 'remaining',
      title: '剩余时间',
      sortable: true,
      render: (row) => {
        const h = row._remaining;
        if (h < 0) {
          return (
            <Badge
              text={`已超时 ${Math.abs(h)} 小时`}
              variant="danger"
              className="animate-pulse"
            />
          );
        }
        if (h < 24) {
          return <Badge text={`${h} 小时`} variant="warning" />;
        }
        return <span className="text-sm text-surface-600">{`${h} 小时`}</span>;
      },
    },
  ];

  const pendingRowData = useMemo(() => {
    return pendingReimbursements.map((r) => {
      const remaining = r.paymentRecord ? getRemainingHours(r.paymentRecord.dueDate) : 0;
      return {
        ...r,
        _remaining: remaining,
        _isOverdue: remaining < 0,
      } as Reimbursement & { _remaining: number; _isOverdue: boolean };
    });
  }, [pendingReimbursements]);

  const paidColumns: TableColumn<Reimbursement>[] = [
    {
      key: 'id',
      title: '单号',
      sortable: true,
      render: (row) => <span className="font-mono text-xs text-surface-600">{row.id.toUpperCase()}</span>,
    },
    {
      key: 'applicant',
      title: '申请人',
      render: (row) => <span className="text-surface-800">{getUserName(row.applicantId)}</span>,
    },
    {
      key: 'department',
      title: '部门',
      render: (row) => <span className="text-surface-600">{getDeptName(row.departmentId)}</span>,
    },
    {
      key: 'title',
      title: '费用说明',
      render: (row) => <span className="text-surface-700">{row.title}</span>,
    },
    {
      key: 'amount',
      title: '金额',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-bold font-number text-surface-900">
          {formatCurrency(row.paymentRecord?.amount || 0)}
        </span>
      ),
    },
    {
      key: 'paymentMethod',
      title: '支付方式',
      render: (row) => {
        const pm = PAYMENT_METHODS.find((p) => p.key === row.paymentRecord?.paymentMethod);
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border',
              pm?.color || 'bg-gray-50 text-gray-700 border-gray-200'
            )}
          >
            <span>{pm?.icon}</span>
            {row.paymentRecord?.paymentMethod}
          </span>
        );
      },
    },
    {
      key: 'payer',
      title: '支付人',
      render: (row) => <span className="text-surface-600">{getUserName(row.paymentRecord?.payerId)}</span>,
    },
    {
      key: 'paidAt',
      title: '支付时间',
      sortable: true,
      render: (row) => <span className="text-sm text-surface-600">{formatDateTime(row.paymentRecord?.paidAt || '')}</span>,
    },
  ];

  const tabs: { key: TabKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'pending', label: '待支付队列', icon: Clock },
    { key: 'paid', label: '已支付记录', icon: CheckCircle2 },
    { key: 'reminder', label: '催办中心', icon: Bell },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50/30 p-6">
      <style>{`
        @keyframes pulse-border-danger {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.35); }
          50% { box-shadow: 0 0 0 5px rgba(239, 68, 68, 0); }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="rounded-3xl bg-white/80 backdrop-blur-sm border border-gray-100 px-8 py-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 via-indigo-500 to-blue-500 shadow-lg shadow-indigo-500/20">
                <CreditCard className="h-7 w-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">财务支付中心</h1>
                <p className="mt-1 text-sm text-gray-500">管理和处理所有报销支付任务</p>
              </div>
            </div>
          </div>

          <div className="mt-6 flex gap-1 p-1 bg-surface-50 rounded-2xl w-fit border border-surface-100">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.key;
              const badgeCount =
                tab.key === 'pending'
                  ? summaryStats.pendingCount
                  : tab.key === 'reminder'
                  ? overdueReimbursements.length
                  : 0;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    'relative inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-white text-primary-700 shadow-sm border border-surface-100'
                      : 'text-surface-500 hover:text-surface-700 hover:bg-white/50'
                  )}
                >
                  <Icon className="w-4 h-4" />
                  {tab.label}
                  {badgeCount > 0 && (
                    <span
                      className={cn(
                        'ml-1 inline-flex items-center justify-center min-w-[20px] h-5 rounded-full px-1.5 text-xs font-bold',
                        tab.key === 'pending' && summaryStats.overtimeCount > 0
                          ? 'bg-red-100 text-red-600'
                          : 'bg-primary-100 text-primary-600'
                      )}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {activeTab === 'pending' && (
          <>
            <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
              <StatCard
                title="待支付笔数"
                value={summaryStats.pendingCount}
                icon={<Clock className="w-6 h-6" />}
                colorScheme="warning"
                trend="当前队列"
              />
              <StatCard
                title="待支付总额"
                value={formatCurrency(summaryStats.pendingAmount)}
                icon={<DollarSign className="w-6 h-6" />}
                colorScheme="primary"
                trend="应付金额"
              />
              <StatCard
                title="超时未付笔数"
                value={summaryStats.overtimeCount}
                icon={<AlertTriangle className="w-6 h-6" />}
                colorScheme="danger"
                trend="需紧急处理"
                trendUp={summaryStats.overtimeCount > 0}
              />
              <StatCard
                title="今日已付"
                value={summaryStats.todayPaid}
                icon={<CheckCircle2 className="w-6 h-6" />}
                colorScheme="success"
                trend="完成笔数"
              />
            </section>

            <section className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100 flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <button
                    onClick={toggleSelectAll}
                    className="inline-flex items-center gap-2 text-sm font-medium text-surface-700 hover:text-primary-600 transition-colors"
                  >
                    {selectedIds.size === pendingReimbursements.length && pendingReimbursements.length > 0 ? (
                      <CheckSquare className="w-5 h-5 text-primary-600" fill="currentColor" />
                    ) : (
                      <Square className="w-5 h-5" />
                    )}
                    全选 ({pendingReimbursements.length})
                  </button>
                  {selectedIds.size > 0 && (
                    <Badge text={`已选 ${selectedIds.size} 项`} variant="primary" />
                  )}
                </div>

                <div className="flex items-center gap-3">
                  <Button
                    variant="primary"
                    size="md"
                    disabled={selectedIds.size === 0}
                    icon={<Zap className="w-4 h-4" />}
                    onClick={() => {
                      const selected = pendingReimbursements.filter((r) => selectedIds.has(r.id));
                      openPaymentModal(selected);
                    }}
                  >
                    批量支付 ({selectedIds.size})
                  </Button>
                </div>
              </div>

              {pendingRowData.length === 0 ? (
                <EmptyState
                  variant="orders"
                  title="暂无待支付单据"
                  description="所有报销单都已处理完成，辛苦啦！"
                />
              ) : (
                <DataTable
                  columns={pendingColumns}
                  data={pendingRowData}
                  rowKey={(r) => r.id}
                  rowActions={(row) => [
                    {
                      label: '标记处理中',
                      onClick: () => {},
                      variant: 'default',
                    },
                    {
                      label: '执行支付',
                      onClick: () => openPaymentModal([row]),
                      variant: 'primary',
                    },
                    {
                      label: '查看详情',
                      onClick: () => setDetailModal({ open: true, reimbursement: row }),
                      variant: 'default',
                    },
                  ]}
                  className="!rounded-none !border-0"
                />
              )}
            </section>
          </>
        )}

        {activeTab === 'paid' && (
          <>
            <section className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-5 flex-wrap gap-4">
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">筛选条件</h2>
                  <p className="mt-0.5 text-sm text-gray-400">按日期、支付方式或支付人筛选</p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Filter className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <select
                      value={paidMethodFilter}
                      onChange={(e) => setPaidMethodFilter(e.target.value)}
                      className="pl-9 pr-8 py-2 rounded-xl border border-surface-200 text-sm bg-white text-surface-700 appearance-none focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                    >
                      <option value="">全部支付方式</option>
                      {PAYMENT_METHODS.map((p) => (
                        <option key={p.key} value={p.key}>
                          {p.key}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
                  </div>
                  <div className="relative">
                    <Users className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-surface-400" />
                    <select
                      value={paidPayerFilter}
                      onChange={(e) => setPaidPayerFilter(e.target.value)}
                      className="pl-9 pr-8 py-2 rounded-xl border border-surface-200 text-sm bg-white text-surface-700 appearance-none focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                    >
                      <option value="">全部支付人</option>
                      {users.filter((u) => u.role === 'finance').map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-surface-400 pointer-events-none" />
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-surface-400" />
                  <input
                    type="date"
                    value={paidDateFrom}
                    onChange={(e) => setPaidDateFrom(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                    placeholder="开始日期"
                  />
                  <span className="text-surface-400">至</span>
                  <input
                    type="date"
                    value={paidDateTo}
                    onChange={(e) => setPaidDateTo(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                    placeholder="结束日期"
                  />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPaidDateFrom('');
                    setPaidDateTo('');
                    setPaidMethodFilter('');
                    setPaidPayerFilter('');
                  }}
                >
                  重置筛选
                </Button>
              </div>
            </section>

            <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
              <div className="lg:col-span-1 rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
                <PieChart
                  data={paymentMethodChartData.length ? paymentMethodChartData : [{ label: '暂无数据', value: 1 }]}
                  title="支付方式占比"
                  height={300}
                />
              </div>
              <div className="lg:col-span-2 rounded-3xl bg-white border border-gray-100 shadow-sm">
                <div className="px-6 py-4 border-b border-surface-100 flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-gray-900">已支付记录</h2>
                  <Badge text={`${filteredPaid.length} 条记录`} variant="success" />
                </div>
                {filteredPaid.length === 0 ? (
                  <EmptyState
                    variant="search"
                    title="无匹配的支付记录"
                    description="尝试调整筛选条件查看更多结果"
                  />
                ) : (
                  <DataTable
                    columns={paidColumns}
                    data={filteredPaid}
                    rowKey={(r) => r.id}
                    className="!rounded-none !border-0"
                  />
                )}
              </div>
            </section>
          </>
        )}

        {activeTab === 'reminder' && (
          <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-5">
              <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-5 flex-wrap gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center">
                      <AlertTriangle className="w-6 h-6 text-red-500" />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-gray-900">超期未付单据</h2>
                      <p className="mt-0.5 text-sm text-gray-400">
                        超过 {PAYMENT_TIMEOUT_HOURS} 小时未支付的单据，共 {overdueReimbursements.length} 笔
                      </p>
                    </div>
                  </div>
                  <Button
                    variant="danger"
                    size="md"
                    icon={<Send className="w-4 h-4" />}
                    onClick={handleGenerateReminder}
                    disabled={overdueReimbursements.length === 0}
                  >
                    一键生成催办通知
                  </Button>
                </div>

                {overdueReimbursements.length === 0 ? (
                  <EmptyState
                    variant="orders"
                    title="太棒了！"
                    description="暂无超期未付的单据，所有支付都在正常流程中"
                  />
                ) : (
                  <div className="space-y-3">
                    {overdueReimbursements.map((r) => {
                      const waitH = r.paymentRecord ? getWaitHours(r.paymentRecord.createdAt) : 0;
                      const count = reminderCounts[r.id] || 0;
                      return (
                        <div
                          key={r.id}
                          className="rounded-2xl border border-red-100 bg-red-50/40 p-5 transition-all hover:bg-red-50/70"
                          style={{ animation: 'pulse-border-danger 2.5s ease-in-out infinite' }}
                        >
                          <div className="flex items-start justify-between flex-wrap gap-4">
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2 mb-2 flex-wrap">
                                <h4 className="font-semibold text-gray-900">{r.title}</h4>
                                <span className="font-mono text-xs text-gray-500">
                                  {r.id.toUpperCase()}
                                </span>
                              </div>
                              <div className="flex items-center gap-4 text-sm text-gray-600 flex-wrap">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="w-3.5 h-3.5" />
                                  {getUserName(r.applicantId)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Building2 className="w-3.5 h-3.5" />
                                  {getDeptName(r.departmentId)}
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <FileText className="w-3.5 h-3.5" />
                                  {formatCurrency(r.paymentRecord?.amount || 0)}
                                </span>
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <Badge text={`已等待 ${waitH} 小时`} variant="danger" />
                              {count > 0 && (
                                <span className="text-xs font-medium text-red-600 inline-flex items-center gap-1">
                                  <Bell className="w-3 h-3" />
                                  已催办 {count} 次
                                </span>
                              )}
                              <Button
                                variant="outline"
                                size="sm"
                                icon={<Send className="w-3.5 h-3.5" />}
                                onClick={() => {
                                  const now = new Date().toISOString();
                                  setReminderHistory((prev) => [
                                    {
                                      id: `rem-${Date.now()}-${r.id}`,
                                      reimbursementId: r.id,
                                      content: `手动催办：${getUserName(r.applicantId)}的「${r.title}」`,
                                      createdAt: now,
                                      operatorId: currentUser?.id || '',
                                    },
                                    ...prev,
                                  ]);
                                  setReminderCounts((prev) => ({
                                    ...prev,
                                    [r.id]: (prev[r.id] || 0) + 1,
                                  }));
                                }}
                              >
                                再次催办
                              </Button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
              <div className="flex items-center gap-3 mb-5">
                <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center">
                  <History className="w-5 h-5 text-violet-500" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-gray-900">催办历史</h2>
                  <p className="mt-0.5 text-sm text-gray-400">共 {reminderHistory.length} 条记录</p>
                </div>
              </div>

              <div className="space-y-4 max-h-[600px] overflow-y-auto pr-1">
                {reminderHistory.length === 0 ? (
                  <EmptyState
                    variant="default"
                    title="暂无催办记录"
                    description="所有单据都在正常支付流程中"
                  />
                ) : (
                  reminderHistory.map((rec) => {
                    const r = reimbursements.find((x) => x.id === rec.reimbursementId);
                    return (
                      <div
                        key={rec.id}
                        className="border-l-2 border-violet-200 pl-4 pb-4 last:pb-0 relative"
                      >
                        <div className="absolute -left-[7px] top-1 w-3 h-3 rounded-full bg-violet-400 border-2 border-white" />
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-xs font-medium text-violet-600 bg-violet-50 px-2 py-0.5 rounded-full">
                            {rec.operatorId === 'system' ? '系统' : getUserName(rec.operatorId)}
                          </span>
                          <span className="text-xs text-gray-400">
                            {formatHoursAgo(rec.createdAt)}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-gray-800 mb-1">
                          {r?.title || rec.content}
                        </p>
                        <p className="text-xs text-gray-500">{rec.content}</p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </section>
        )}

        <Modal
          open={paymentModal.open}
          onClose={() => setPaymentModal({ open: false, reimbursements: [] })}
          title="执行支付"
          size="lg"
          footer={
            <>
              <Button
                variant="outline"
                size="md"
                onClick={() => setPaymentModal({ open: false, reimbursements: [] })}
              >
                取消
              </Button>
              <Button variant="primary" size="md" icon={<Zap className="w-4 h-4" />} onClick={confirmPayment}>
                确认支付
              </Button>
            </>
          }
        >
          <div className="space-y-6">
            <div className="rounded-2xl bg-gradient-to-br from-primary-50/80 to-violet-50/60 border border-primary-100 p-5">
              <div className="flex items-center justify-between mb-4">
                <span className="text-sm font-medium text-primary-700">支付汇总</span>
                <Badge text={`${paymentModal.reimbursements.length} 笔`} variant="primary" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-500 mb-1">本次支付总额</p>
                  <p className="text-2xl font-bold font-number text-primary-700">
                    {formatCurrency(
                      paymentModal.reimbursements.reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0)
                    )}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500 mb-1">涉及员工</p>
                  <p className="text-xl font-semibold text-gray-800">
                    {new Set(paymentModal.reimbursements.map((r) => r.applicantId)).size} 人
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-800 mb-3 block">选择支付方式</label>
              <div className="grid grid-cols-4 gap-3">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.key}
                    onClick={() => setPaymentMethod(pm.key)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-2 p-4 rounded-2xl border-2 transition-all',
                      paymentMethod === pm.key
                        ? 'border-primary-400 bg-primary-50 shadow-md shadow-primary-500/10 scale-[1.02]'
                        : 'border-surface-100 bg-white hover:border-surface-200 hover:bg-surface-50'
                    )}
                  >
                    <span className="text-2xl">{pm.icon}</span>
                    <span
                      className={cn(
                        'text-sm font-medium',
                        paymentMethod === pm.key ? 'text-primary-700' : 'text-gray-700'
                      )}
                    >
                      {pm.key}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-800 mb-3 block">备注信息</label>
              <textarea
                value={paymentRemark}
                onChange={(e) => setPaymentRemark(e.target.value)}
                placeholder="请输入支付备注（选填）..."
                rows={3}
                className="w-full px-4 py-3 rounded-xl border border-surface-200 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400 placeholder:text-surface-400"
              />
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-800 mb-3 block">
                支付明细 ({paymentModal.reimbursements.length})
              </label>
              <div className="rounded-xl border border-surface-100 max-h-48 overflow-y-auto">
                {paymentModal.reimbursements.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between px-4 py-3 border-b border-surface-50 last:border-b-0 hover:bg-surface-50/50"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">{r.title}</p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {getUserName(r.applicantId)} · {r.id.toUpperCase()}
                      </p>
                    </div>
                    <span className="font-bold font-number text-gray-900">
                      {formatCurrency(r.paymentRecord?.amount || 0)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </Modal>

        <Modal
          open={detailModal.open}
          onClose={() => setDetailModal({ open: false, reimbursement: null })}
          title="支付详情"
          size="md"
        >
          {detailModal.reimbursement && (
            <div className="space-y-4">
              <div className="rounded-2xl bg-gradient-to-br from-blue-50 via-indigo-50 to-violet-50 p-6 border border-blue-100">
                <p className="text-xs text-blue-600 font-medium mb-1">单号</p>
                <p className="text-xl font-bold font-mono text-gray-900">
                  {detailModal.reimbursement.id.toUpperCase()}
                </p>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-surface-100">
                  <span className="text-sm text-gray-500">费用说明</span>
                  <span className="text-sm font-medium text-gray-800">
                    {detailModal.reimbursement.title}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-100">
                  <span className="text-sm text-gray-500">申请人</span>
                  <span className="text-sm font-medium text-gray-800">
                    {getUserName(detailModal.reimbursement.applicantId)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-100">
                  <span className="text-sm text-gray-500">所属部门</span>
                  <span className="text-sm font-medium text-gray-800">
                    {getDeptName(detailModal.reimbursement.departmentId)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-100">
                  <span className="text-sm text-gray-500">支付金额</span>
                  <span className="text-lg font-bold text-primary-600">
                    {formatCurrency(detailModal.reimbursement.paymentRecord?.amount || 0)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-surface-100">
                  <span className="text-sm text-gray-500">审批完成</span>
                  <span className="text-sm text-gray-800">
                    {formatDateTime(detailModal.reimbursement.updatedAt)}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-sm text-gray-500">支付截止</span>
                  <span className="text-sm font-medium text-red-600">
                    {formatDateTime(detailModal.reimbursement.paymentRecord?.dueDate || '')}
                  </span>
                </div>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </div>
  );
}
