import { useState, useMemo } from 'react';
import {
  PieChart as PieIcon,
  Calendar,
  Settings2,
  Save,
  X,
  Building2,
  Users,
  DollarSign,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Target,
  Wallet,
  CreditCard,
  Pencil,
} from 'lucide-react';
import type { Budget, Department, Reimbursement } from '@/types';
import { useDataStore, useAuthStore, useBudgetStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDateTime, formatDate } from '@/utils/formatters';
import StatCard from '@/components/common/StatCard';
import Button from '@/components/common/Button';
import GaugeChart from '@/components/charts/GaugeChart';
import LineChart from '@/components/charts/LineChart';
import Badge from '@/components/common/Badge';
import DataTable, { type TableColumn } from '@/components/common/DataTable';
import Modal from '@/components/common/Modal';

interface BudgetAdjustRecord {
  id: string;
  departmentId: string;
  field: string;
  oldValue: string;
  newValue: string;
  operatorId: string;
  createdAt: string;
}

interface EditingState {
  amount: number;
  threshold: number;
}

const mockAdjustHistory: BudgetAdjustRecord[] = [
  { id: 'adj-001', departmentId: 'dept-001', field: '月度预算', oldValue: '120,000', newValue: '150,000', operatorId: 'user-006', createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 'adj-002', departmentId: 'dept-002', field: '预警阈值', oldValue: '70%', newValue: '80%', operatorId: 'user-006', createdAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString() },
  { id: 'adj-003', departmentId: 'dept-001', field: '预警阈值', oldValue: '85%', newValue: '80%', operatorId: 'user-006', createdAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() },
];

export default function BudgetManagementPage() {
  const { budgets, departments, users, reimbursements } = useDataStore();
  const { currentUser } = useAuthStore();
  const { updateBudgetThreshold } = useBudgetStore();

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const [selectedMonth, setSelectedMonth] = useState(defaultMonth);

  const [adjustHistory, setAdjustHistory] = useState<BudgetAdjustRecord[]>(mockAdjustHistory);
  const [editingIds, setEditingIds] = useState<Record<string, EditingState>>({});
  const [batchModal, setBatchModal] = useState({ open: false });
  const [batchAmount, setBatchAmount] = useState('');
  const [batchThreshold, setBatchThreshold] = useState(80);
  const [batchAction, setBatchAction] = useState<'set' | 'increase' | 'decrease'>('set');

  const getUserName = (id?: string) => users.find((u) => u.id === id)?.name || '-';
  const getDeptName = (id: string) => departments.find((d) => d.id === id)?.name || '-';

  const summaryStats = useMemo(() => {
    const totalBudget = budgets.reduce((s, b) => s + b.amount, 0);
    const totalUsed = budgets.reduce((s, b) => s + b.used, 0);
    const avgUsage = totalBudget > 0 ? Math.round((totalUsed / totalBudget) * 100) : 0;
    const deptCount = budgets.length || 1;

    const approvedAmount = reimbursements
      .filter((r) => r.status === 'approved' || r.status === 'paid')
      .reduce((s, r) => s + r.totalAmount, 0);
    const paidAmount = reimbursements
      .filter((r) => r.paymentRecord?.status === 'paid')
      .reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0);
    const pendingAmount = reimbursements
      .filter((r) => r.paymentRecord?.status === 'pending')
      .reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0);
    const overspent = totalUsed > totalBudget ? totalUsed - totalBudget : 0;

    return {
      totalBudget,
      totalUsed,
      remaining: Math.max(0, totalBudget - totalUsed),
      avgUsage,
      deptCount,
      approvedAmount,
      paidAmount,
      pendingAmount,
      overspent,
    };
  }, [budgets, reimbursements]);

  const deptBudgetDetails = useMemo(() => {
    return budgets.map((b) => {
      const dept = departments.find((d) => d.id === b.departmentId);
      const manager = users.find((u) => u.id === dept?.managerId);
      const usagePercent = b.amount > 0 ? Math.round((b.used / b.amount) * 100) : 0;

      const deptReimbursements = reimbursements.filter(
        (r) => r.departmentId === b.departmentId
      );
      const approved = deptReimbursements
        .filter((r) => r.status === 'approved' || r.status === 'paid')
        .reduce((s, r) => s + r.totalAmount, 0);
      const paid = deptReimbursements
        .filter((r) => r.paymentRecord?.status === 'paid')
        .reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0);
      const pending = deptReimbursements
        .filter((r) => r.paymentRecord?.status === 'pending')
        .reduce((s, r) => s + (r.paymentRecord?.amount || 0), 0);
      const overspent = b.used > b.amount ? b.used - b.amount : 0;

      const trendLabels: string[] = [];
      const trendData: number[] = [];
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        trendLabels.push(`${d.getMonth() + 1}月`);
        const monthTotal = reimbursements
          .filter((r) => {
            const rd = new Date(r.createdAt);
            return (
              r.departmentId === b.departmentId &&
              rd.getFullYear() === d.getFullYear() &&
              rd.getMonth() === d.getMonth()
            );
          })
          .reduce((s, r) => s + r.totalAmount, 0);
        trendData.push(monthTotal || Math.round(b.amount * (0.3 + Math.random() * 0.5)));
      }

      return {
        budget: b,
        department: dept,
        manager,
        usagePercent,
        approved,
        paid,
        pending,
        overspent,
        trendLabels,
        trendData,
      };
    });
  }, [budgets, departments, users, reimbursements]);

  const startEdit = (budgetId: string, amount: number, threshold: number) => {
    setEditingIds((prev) => ({
      ...prev,
      [budgetId]: { amount, threshold },
    }));
  };

  const cancelEdit = (budgetId: string) => {
    setEditingIds((prev) => {
      const next = { ...prev };
      delete next[budgetId];
      return next;
    });
  };

  const saveEdit = (budget: Budget) => {
    const edit = editingIds[budget.id];
    if (!edit) return;

    const records: BudgetAdjustRecord[] = [];
    if (edit.amount !== budget.amount) {
      records.push({
        id: `adj-${Date.now()}-amt`,
        departmentId: budget.departmentId,
        field: '月度预算',
        oldValue: budget.amount.toLocaleString('zh-CN'),
        newValue: edit.amount.toLocaleString('zh-CN'),
        operatorId: currentUser?.id || '',
        createdAt: new Date().toISOString(),
      });
    }
    if (edit.threshold !== budget.threshold) {
      records.push({
        id: `adj-${Date.now()}-thr`,
        departmentId: budget.departmentId,
        field: '预警阈值',
        oldValue: `${budget.threshold}%`,
        newValue: `${edit.threshold}%`,
        operatorId: currentUser?.id || '',
        createdAt: new Date().toISOString(),
      });
    }
    if (records.length > 0) {
      setAdjustHistory((prev) => [...records, ...prev]);
    }

    updateBudgetThreshold(budget.departmentId, edit.threshold);
    cancelEdit(budget.id);
  };

  const confirmBatchAdjust = () => {
    const records: BudgetAdjustRecord[] = budgets.map((b) => {
      let newAmount = b.amount;
      if (batchAction === 'set' && batchAmount) {
        newAmount = Number(batchAmount);
      } else if (batchAction === 'increase' && batchAmount) {
        newAmount = b.amount + Number(batchAmount);
      } else if (batchAction === 'decrease' && batchAmount) {
        newAmount = Math.max(0, b.amount - Number(batchAmount));
      }
      return {
        id: `adj-${Date.now()}-${b.departmentId}`,
        departmentId: b.departmentId,
        field: '批量调整',
        oldValue: `预算:${b.amount.toLocaleString('zh-CN')} 阈值:${b.threshold}%`,
        newValue: `预算:${newAmount.toLocaleString('zh-CN')} 阈值:${batchThreshold}%`,
        operatorId: currentUser?.id || '',
        createdAt: new Date().toISOString(),
      };
    });
    setAdjustHistory((prev) => [...records, ...prev]);
    budgets.forEach((b) => updateBudgetThreshold(b.departmentId, batchThreshold));
    setBatchModal({ open: false });
  };

  const historyColumns: TableColumn<BudgetAdjustRecord>[] = [
    {
      key: 'department',
      title: '部门',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-surface-700 font-medium">
          <Building2 className="w-3.5 h-3.5 text-surface-400" />
          {getDeptName(row.departmentId)}
        </span>
      ),
    },
    {
      key: 'field',
      title: '调整字段',
      render: (row) => (
        <Badge text={row.field} variant={row.field.includes('预警') ? 'warning' : 'primary'} />
      ),
    },
    {
      key: 'oldValue',
      title: '调整前',
      render: (row) => <span className="font-mono text-sm text-surface-600">{row.oldValue}</span>,
    },
    {
      key: 'arrow',
      title: '',
      align: 'center',
      render: () => (
        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-primary-50 text-primary-500">
          <TrendingUp className="w-3.5 h-3.5" />
        </span>
      ),
    },
    {
      key: 'newValue',
      title: '调整后',
      render: (row) => (
        <span className="font-mono text-sm font-semibold text-primary-600">{row.newValue}</span>
      ),
    },
    {
      key: 'operator',
      title: '操作人',
      render: (row) => <span className="text-sm text-surface-600">{getUserName(row.operatorId)}</span>,
    },
    {
      key: 'createdAt',
      title: '操作时间',
      render: (row) => (
        <span className="text-sm text-surface-500">{formatDateTime(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-amber-50/30 p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="rounded-3xl bg-white/80 backdrop-blur-sm border border-gray-100 px-8 py-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 via-orange-500 to-red-500 shadow-lg shadow-amber-500/20">
                <Target className="h-7 w-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">预算管理</h1>
                <p className="mt-1 text-sm text-gray-500">配置各部门月度预算，监控执行情况</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-surface-400" />
                <input
                  type="month"
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                />
              </div>
              <Button
                variant="secondary"
                size="md"
                icon={<Settings2 className="w-4 h-4" />}
                onClick={() => setBatchModal({ open: true })}
              >
                批量调整
              </Button>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="总预算"
              value={formatCurrency(summaryStats.totalBudget)}
              icon={<Wallet className="w-6 h-6" />}
              colorScheme="primary"
              trend={`${summaryStats.deptCount} 个部门`}
            />
            <StatCard
              title="已使用"
              value={formatCurrency(summaryStats.totalUsed)}
              icon={<CreditCard className="w-6 h-6" />}
              colorScheme="warning"
              trend={`占比 ${summaryStats.avgUsage}%`}
              trendUp={summaryStats.avgUsage > 60}
            />
            <StatCard
              title="剩余预算"
              value={formatCurrency(summaryStats.remaining)}
              icon={<DollarSign className="w-6 h-6" />}
              colorScheme="success"
              trend={summaryStats.overspent > 0 ? `超支 ${formatCurrency(summaryStats.overspent)}` : '正常范围内'}
            />
            <StatCard
              title="平均使用率"
              value={`${summaryStats.avgUsage}%`}
              icon={<PieIcon className="w-6 h-6" />}
              colorScheme={summaryStats.avgUsage > 80 ? 'danger' : summaryStats.avgUsage > 60 ? 'warning' : 'success'}
              trend={summaryStats.avgUsage > 80 ? '接近上限' : summaryStats.avgUsage > 60 ? '适度使用' : '使用充足'}
              trendUp={summaryStats.avgUsage > 70}
            />
          </div>
        </header>

        <section className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-50 flex items-center justify-center">
                <Building2 className="w-5 h-5 text-primary-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">部门预算配置</h2>
                <p className="mt-0.5 text-sm text-gray-400">
                  点击「编辑」可调整部门预算金额和预警阈值
                </p>
              </div>
            </div>
            <Badge text={`${deptBudgetDetails.length} 个部门`} variant="primary" />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {deptBudgetDetails.map((item) => {
              const isEditing = !!editingIds[item.budget.id];
              const edit = editingIds[item.budget.id];
              const usageColor =
                item.usagePercent >= item.budget.threshold
                  ? 'danger'
                  : item.usagePercent >= item.budget.threshold * 0.8
                  ? 'warning'
                  : 'success';

              return (
                <div
                  key={item.budget.id}
                  className={cn(
                    'rounded-2xl border p-6 transition-all duration-300',
                    item.overspent > 0
                      ? 'border-red-200 bg-gradient-to-br from-red-50/50 to-white'
                      : item.usagePercent >= item.budget.threshold
                      ? 'border-amber-200 bg-gradient-to-br from-amber-50/50 to-white'
                      : 'border-surface-100 bg-white hover:border-primary-100 hover:shadow-md'
                  )}
                >
                  <div className="flex items-start justify-between mb-5 flex-wrap gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary-400 to-indigo-500 flex items-center justify-center shadow-md shadow-primary-500/20">
                        <Users className="w-6 h-6 text-white" />
                      </div>
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">
                          {item.department?.name || '未知部门'}
                        </h3>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-xs text-gray-500">负责人:</span>
                          <span className="text-sm font-medium text-gray-700">
                            {item.manager?.name || '-'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {!isEditing ? (
                      <Button
                        variant="outline"
                        size="sm"
                        icon={<Pencil className="w-3.5 h-3.5" />}
                        onClick={() =>
                          startEdit(item.budget.id, item.budget.amount, item.budget.threshold)
                        }
                      >
                        编辑
                      </Button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<X className="w-3.5 h-3.5" />}
                          onClick={() => cancelEdit(item.budget.id)}
                        >
                          取消
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          icon={<Save className="w-3.5 h-3.5" />}
                          onClick={() => saveEdit(item.budget)}
                        >
                          保存
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="flex flex-col items-center justify-center p-4 rounded-2xl bg-gradient-to-br from-surface-50 to-white border border-surface-100">
                      <GaugeChart
                        percent={item.usagePercent}
                        size={180}
                        label={`阈值 ${item.budget.threshold}%`}
                        thresholds={{ warnAt: item.budget.threshold * 0.7, dangerAt: item.budget.threshold }}
                      />
                    </div>

                    <div className="space-y-3">
                      {isEditing ? (
                        <>
                          <div>
                            <label className="text-xs font-medium text-gray-600 mb-1.5 block">
                              月度预算金额
                            </label>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 font-medium">
                                ¥
                              </span>
                              <input
                                type="number"
                                value={edit?.amount ?? item.budget.amount}
                                onChange={(e) =>
                                  setEditingIds((prev) => ({
                                    ...prev,
                                    [item.budget.id]: {
                                      ...(prev[item.budget.id] || {
                                        amount: item.budget.amount,
                                        threshold: item.budget.threshold,
                                      }),
                                      amount: Number(e.target.value),
                                    },
                                  }))
                                }
                                className="w-full pl-7 pr-4 py-2.5 rounded-xl border border-surface-200 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
                              />
                            </div>
                          </div>
                          <div>
                            <div className="flex items-center justify-between mb-1.5">
                              <label className="text-xs font-medium text-gray-600">
                                预警阈值
                              </label>
                              <span className="text-sm font-bold font-number text-primary-600">
                                {edit?.threshold ?? item.budget.threshold}%
                              </span>
                            </div>
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={edit?.threshold ?? item.budget.threshold}
                              onChange={(e) =>
                                setEditingIds((prev) => ({
                                  ...prev,
                                  [item.budget.id]: {
                                    ...(prev[item.budget.id] || {
                                      amount: item.budget.amount,
                                      threshold: item.budget.threshold,
                                    }),
                                    threshold: Number(e.target.value),
                                  },
                                }))
                              }
                              className="w-full h-2 rounded-full appearance-none cursor-pointer bg-gradient-to-r from-emerald-200 via-amber-200 to-red-200"
                            />
                            <div className="flex justify-between text-xs text-gray-400 mt-1">
                              <span>0%</span>
                              <span>50%</span>
                              <span>100%</span>
                            </div>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-surface-50/70">
                            <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                              <Target className="w-4 h-4 text-gray-400" />
                              月度预算
                            </span>
                            <span className="font-bold font-number text-gray-900">
                              {formatCurrency(item.budget.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between py-2 px-3 rounded-xl bg-surface-50/70">
                            <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                              <AlertTriangle className="w-4 h-4 text-amber-400" />
                              预警阈值
                            </span>
                            <span className="font-bold font-number text-amber-600">
                              {item.budget.threshold}%
                            </span>
                          </div>
                          <div
                            className={cn(
                              'flex items-center justify-between py-2 px-3 rounded-xl border',
                              item.overspent > 0
                                ? 'bg-red-50 border-red-100'
                                : 'bg-emerald-50 border-emerald-100'
                            )}
                          >
                            <span className="inline-flex items-center gap-1.5 text-sm text-gray-600">
                              {item.overspent > 0 ? (
                                <AlertTriangle className="w-4 h-4 text-red-500" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                              )}
                              剩余预算
                            </span>
                            <span
                              className={cn(
                                'font-bold font-number',
                                item.overspent > 0 ? 'text-red-600' : 'text-emerald-600'
                              )}
                            >
                              {item.overspent > 0
                                ? `超支 ${formatCurrency(item.overspent)}`
                                : formatCurrency(item.budget.amount - item.budget.used)}
                            </span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-5 pt-5 border-t border-surface-100">
                    <h4 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-primary-500" />
                      预算执行明细
                    </h4>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                      <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-50 to-white border border-emerald-100">
                        <p className="text-xs text-gray-500 mb-1">已批准</p>
                        <p className="text-base font-bold font-number text-emerald-700">
                          {formatCurrency(item.approved)}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-gradient-to-br from-blue-50 to-white border border-blue-100">
                        <p className="text-xs text-gray-500 mb-1">已支付</p>
                        <p className="text-base font-bold font-number text-blue-700">
                          {formatCurrency(item.paid)}
                        </p>
                      </div>
                      <div className="p-3 rounded-xl bg-gradient-to-br from-amber-50 to-white border border-amber-100">
                        <p className="text-xs text-gray-500 mb-1">待支付</p>
                        <p className="text-base font-bold font-number text-amber-700">
                          {formatCurrency(item.pending)}
                        </p>
                      </div>
                      <div
                        className={cn(
                          'p-3 rounded-xl border',
                          item.overspent > 0
                            ? 'bg-gradient-to-br from-red-50 to-white border-red-100'
                            : 'bg-gradient-to-br from-surface-50 to-white border-surface-100'
                        )}
                      >
                        <p className="text-xs text-gray-500 mb-1">超支金额</p>
                        <p
                          className={cn(
                            'text-base font-bold font-number',
                            item.overspent > 0 ? 'text-red-700' : 'text-gray-500'
                          )}
                        >
                          {item.overspent > 0 ? formatCurrency(item.overspent) : '-'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-5 border-t border-surface-100">
                    <h4 className="text-sm font-semibold text-gray-800 mb-3 flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-primary-500" />
                      部门月度趋势（最近6个月）
                    </h4>
                    <div className="h-40">
                      <LineChart
                        labels={item.trendLabels}
                        datasets={[{ label: '月度费用', data: item.trendData }]}
                        height={160}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 flex items-center justify-center">
                <History className="w-5 h-5 text-violet-500" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">预算调整历史记录</h2>
                <p className="mt-0.5 text-sm text-gray-400">
                  记录所有预算配置变更操作
                </p>
              </div>
            </div>
            <Badge text={`${adjustHistory.length} 条记录`} variant="primary" />
          </div>
          <DataTable
            columns={historyColumns}
            data={adjustHistory}
            rowKey={(r) => r.id}
            className="!rounded-none !border-0"
          />
        </section>

        <Modal
          open={batchModal.open}
          onClose={() => setBatchModal({ open: false })}
          title="批量调整预算"
          size="lg"
          footer={
            <>
              <Button variant="outline" size="md" onClick={() => setBatchModal({ open: false })}>
                取消
              </Button>
              <Button variant="primary" size="md" icon={<Save className="w-4 h-4" />} onClick={confirmBatchAdjust}>
                确认调整
              </Button>
            </>
          }
        >
          <div className="space-y-6">
            <div className="rounded-2xl bg-amber-50 border border-amber-100 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-amber-800">批量调整将影响所有部门</p>
                  <p className="text-xs text-amber-600 mt-1">
                    此操作会同时更新所有部门的预算配置，请谨慎操作
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-800 mb-3 block">调整方式</label>
              <div className="grid grid-cols-3 gap-3">
                {(
                  [
                    { key: 'set', label: '设置为', desc: '统一金额' },
                    { key: 'increase', label: '增加', desc: '每人加' },
                    { key: 'decrease', label: '减少', desc: '每人减' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setBatchAction(opt.key)}
                    className={cn(
                      'flex flex-col items-center justify-center gap-1 p-4 rounded-2xl border-2 transition-all',
                      batchAction === opt.key
                        ? 'border-primary-400 bg-primary-50 shadow-md shadow-primary-500/10 scale-[1.02]'
                        : 'border-surface-100 bg-white hover:border-surface-200 hover:bg-surface-50'
                    )}
                  >
                    <span className="text-sm font-semibold text-gray-800">{opt.label}</span>
                    <span className="text-xs text-gray-500">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-gray-800 mb-2 block">
                调整金额（{batchAction === 'set' ? '设置后的金额' : '调整幅度'}）
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 font-medium text-lg">
                  ¥
                </span>
                <input
                  type="number"
                  value={batchAmount}
                  onChange={(e) => setBatchAmount(e.target.value)}
                  placeholder={batchAction === 'set' ? '请输入目标预算金额' : '请输入调整金额'}
                  className="w-full pl-10 pr-4 py-3.5 rounded-xl border border-surface-200 text-lg font-mono focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400 placeholder:text-surface-300"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-sm font-semibold text-gray-800 block">统一预警阈值</label>
                <span className="text-xl font-bold font-number text-primary-600">
                  {batchThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={batchThreshold}
                onChange={(e) => setBatchThreshold(Number(e.target.value))}
                className="w-full h-3 rounded-full appearance-none cursor-pointer bg-gradient-to-r from-emerald-200 via-amber-200 to-red-200"
              />
              <div className="flex justify-between text-xs text-gray-400 mt-1.5">
                <span className="text-emerald-500">宽松 0%</span>
                <span className="text-amber-500">适中 50%</span>
                <span className="text-red-500">严格 100%</span>
              </div>
            </div>

            <div className="rounded-2xl bg-gradient-to-br from-primary-50/80 to-violet-50/60 border border-primary-100 p-5">
              <p className="text-sm font-semibold text-primary-700 mb-3">调整预览</p>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-500">涉及部门数量:</span>
                  <span className="ml-2 font-semibold text-gray-800">{budgets.length} 个</span>
                </div>
                <div>
                  <span className="text-gray-500">调整方式:</span>
                  <span className="ml-2 font-semibold text-gray-800">
                    {batchAction === 'set' ? '统一设置' : batchAction === 'increase' ? '整体增加' : '整体减少'}
                  </span>
                </div>
                {batchAmount && (
                  <div className="col-span-2">
                    <span className="text-gray-500">金额变动:</span>
                    <span className="ml-2 font-semibold text-primary-700 font-mono">
                      ¥{Number(batchAmount).toLocaleString('zh-CN')}
                      {batchAction !== 'set' && ' / 每个部门'}
                    </span>
                  </div>
                )}
                <div className="col-span-2">
                  <span className="text-gray-500">预警阈值:</span>
                  <span className="ml-2 font-semibold text-amber-600 font-mono">
                    统一设置为 {batchThreshold}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}
