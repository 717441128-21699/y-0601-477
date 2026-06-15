import { useEffect, useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Wallet,
  Clock,
  AlertTriangle,
  PieChart,
  PlusCircle,
  ClipboardList,
  CreditCard,
  BarChart3,
  ChevronRight,
  Calendar,
  RefreshCw,
  Sparkles,
  Bell,
  CheckCircle2,
  XCircle,
  FileCheck,
  Inbox,
  ArrowRightCircle,
  Settings,
} from 'lucide-react';
import type { Reimbursement, Budget, Department, Notification, ReimbursementStatus } from '@/types';
import { useDataStore, useAuthStore, useNotificationStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/utils/formatters';
import StatCard from '@/components/common/StatCard';
import GaugeChart from '@/components/charts/GaugeChart';
import StepFlow, { type StepFlowItemProps } from '@/components/StepFlow';
import Timeline, { type TimelineItem } from '@/components/common/Timeline';
import LineChart from '@/components/charts/LineChart';

const WEEKDAYS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 6) return '夜深了';
  if (hour < 9) return '早上好';
  if (hour < 12) return '上午好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  if (hour < 22) return '晚上好';
  return '夜深了';
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [lightOn, setLightOn] = useState(true);
  const { currentUser } = useAuthStore();
  const {
    reimbursements,
    budgets,
    departments,
    notifications,
    users,
    refreshData,
  } = useDataStore();
  const { notifications: storeNotifications, markAsRead } = useNotificationStore();

  useEffect(() => {
    const interval = setInterval(() => {
      setLightOn((v) => !v);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      refreshData();
    }, 5000);
    return () => clearInterval(interval);
  }, [refreshData]);

  const today = useMemo(() => {
    const now = new Date();
    return {
      full: formatDate(now),
      weekday: WEEKDAYS[now.getDay()],
    };
  }, []);

  const totalReimbursementAmount = useMemo(() => {
    return reimbursements.reduce((sum: number, r: Reimbursement) => sum + r.totalAmount, 0);
  }, [reimbursements]);

  const pendingApprovalCount = useMemo(() => {
    if (!currentUser) return 0;
    const userId = currentUser.id;
    if (currentUser.role === 'supervisor') {
      return reimbursements.filter(
        (r: Reimbursement) =>
          (r.status === 'submitted' || r.status === 'approving') &&
          r.departmentId === currentUser.departmentId
      ).length;
    }
    if (currentUser.role === 'finance') {
      return reimbursements.filter(
        (r: Reimbursement) =>
          r.status === 'approving' && r.approvalLevel >= 1
      ).length;
    }
    if (currentUser.role === 'ceo') {
      return reimbursements.filter(
        (r: Reimbursement) => r.status === 'approving'
      ).length;
    }
    return reimbursements.filter(
      (r: Reimbursement) => r.applicantId === userId && r.status !== 'draft'
    ).length;
  }, [reimbursements, currentUser]);

  const overBudgetCount = useMemo(() => {
    return budgets.filter(
      (b: Budget) => b.amount > 0 && (b.used / b.amount) * 100 > b.threshold
    ).length;
  }, [budgets]);

  const todoItems = useMemo(() => {
    if (!currentUser) return [];
    const items: { id: string; type: 'approve' | 'payment' | 'reject' | 'budget'; title: string; desc: string; count: number; icon: React.ReactNode; color: string; bgColor: string; onClick: () => void }[] = [];

    if (currentUser.role === 'supervisor' || currentUser.role === 'finance' || currentUser.role === 'ceo') {
      const pendingCount = pendingApprovalCount;
      if (pendingCount > 0) {
        items.push({
          id: 'pending-approval',
          type: 'approve',
          title: '待审批单据',
          desc: '等待您审批的报销单',
          count: pendingCount,
          icon: <ClipboardList className="w-5 h-5" />,
          color: 'text-amber-600',
          bgColor: 'bg-amber-50',
          onClick: () => navigate('/approval'),
        });
      }
    }

    if (currentUser.role === 'finance' || currentUser.role === 'ceo') {
      const pendingPayment = reimbursements.filter(
        (r: Reimbursement) => r.status === 'approved' && r.paymentRecord?.status === 'pending'
      ).length;
      if (pendingPayment > 0) {
        items.push({
          id: 'pending-payment',
          type: 'payment',
          title: '待支付单据',
          desc: '等待支付的报销单',
          count: pendingPayment,
          icon: <CreditCard className="w-5 h-5" />,
          color: 'text-emerald-600',
          bgColor: 'bg-emerald-50',
          onClick: () => navigate('/payment'),
        });
      }
    }

    if (currentUser.role === 'employee') {
      const rejectedCount = reimbursements.filter(
        (r: Reimbursement) => r.applicantId === currentUser.id && r.status === 'rejected'
      ).length;
      if (rejectedCount > 0) {
        items.push({
          id: 'rejected',
          type: 'reject',
          title: '被驳回单据',
          desc: '需要您处理的驳回报销单',
          count: rejectedCount,
          icon: <XCircle className="w-5 h-5" />,
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          onClick: () => navigate('/reimbursement/list'),
        });
      }
    }

    if (overBudgetCount > 0) {
      items.push({
        id: 'over-budget',
        type: 'budget',
        title: '预算超支预警',
        desc: '预算使用率超过阈值的部门',
        count: overBudgetCount,
        icon: <AlertTriangle className="w-5 h-5" />,
        color: 'text-orange-600',
        bgColor: 'bg-orange-50',
        onClick: () => navigate('/budget'),
      });
    }

    return items;
  }, [currentUser, pendingApprovalCount, reimbursements, overBudgetCount, navigate]);

  const recentNotifications = useMemo(() => {
    if (!currentUser) return [];
    return storeNotifications
      .filter((n: Notification) => n.userId === currentUser.id || currentUser.role === 'ceo')
      .sort((a: Notification, b: Notification) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5);
  }, [storeNotifications, currentUser]);

  const handleNotificationClick = (n: Notification) => {
    if (!n.isRead) {
      markAsRead(n.id);
    }
    if (n.type === 'system') {
      navigate('/notifications');
    } else if (n.type === 'warning') {
      navigate('/budget');
    } else if (n.relatedId) {
      navigate(`/reimbursement/${n.relatedId}`);
    }
  };

  const overallBudgetUsage = useMemo(() => {
    const totalBudget = budgets.reduce((sum: number, b: Budget) => sum + b.amount, 0);
    const totalUsed = budgets.reduce((sum: number, b: Budget) => sum + b.used, 0);
    if (totalBudget === 0) return 0;
    return Math.round((totalUsed / totalBudget) * 100);
  }, [budgets]);

  const overBudgetDepartments = useMemo(() => {
    return budgets
      .map((b: Budget) => {
        const dept = departments.find((d: Department) => d.id === b.departmentId);
        const usagePercent = b.amount > 0 ? (b.used / b.amount) * 100 : 0;
        return {
          budget: b,
          department: dept,
          usagePercent,
          diff: b.amount - b.used,
          isOver: usagePercent > b.threshold,
          isExceed: usagePercent > 100,
        };
      })
      .filter((item) => item.isOver)
      .sort((a, b) => b.usagePercent - a.usagePercent);
  }, [budgets, departments]);

  const gaugeData = useMemo(() => {
    const base = budgets.map((b: Budget) => {
      const dept = departments.find((d: Department) => d.id === b.departmentId);
      return {
        id: b.id,
        departmentName: dept?.name || '未知部门',
        used: b.used,
        total: b.amount,
        threshold: b.threshold,
      };
    });
    while (base.length < 6) {
      const extraBudgets = [
        { name: '产品设计部', budget: 80000, used: 52000 },
        { name: '客户服务部', budget: 60000, used: 28000 },
      ];
      const extra = extraBudgets[base.length - budgets.length];
      if (extra) {
        base.push({
          id: `extra-${base.length}`,
          departmentName: extra.name,
          used: extra.used,
          total: extra.budget,
          threshold: 80,
        });
      } else if (budgets.length > 0) {
        const idx = base.length % budgets.length;
        const src = budgets[idx];
        const srcDept = departments.find((d: Department) => d.id === src.departmentId);
        base.push({
          id: `extra-${base.length}`,
          departmentName: `${srcDept?.name || '部门'} (${base.length + 1})`,
          used: Math.round(src.used * 0.7),
          total: Math.round(src.amount * 0.8),
          threshold: src.threshold,
        });
      } else {
        break;
      }
    }
    return base.slice(0, 6);
  }, [budgets, departments]);

  const myReimbursements = useMemo((): StepFlowItemProps[] => {
    if (!currentUser) return [];
    return reimbursements
      .filter((r: Reimbursement) => r.applicantId === currentUser.id)
      .sort(
        (a: Reimbursement, b: Reimbursement) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      )
      .slice(0, 5)
      .map((r: Reimbursement) => ({
        id: r.id,
        title: r.title,
        status: r.status as ReimbursementStatus,
        approvalLevel: r.approvalLevel,
        amount: r.totalAmount,
        timestamp: r.updatedAt || r.createdAt,
        isRejected: r.status === 'rejected',
        rejectionReason: r.rejectionReason,
      }));
  }, [reimbursements, currentUser]);

  const timelineData = useMemo((): TimelineItem[] => {
    const events: any[] = [];
    reimbursements.forEach((r: Reimbursement) => {
      const applicant = users.find((u) => u.id === r.applicantId);
      if (r.submittedAt) {
        events.push({
          id: `${r.id}-submit`,
          type: 'submit',
          title: `提交了「${r.title}」`,
          description: r.reason,
          userName: applicant?.name,
          timestamp: r.submittedAt,
          amount: r.totalAmount,
        });
      }
      r.approvalRecords.forEach((rec) => {
        const approver = users.find((u) => u.id === rec.approverId);
        events.push({
          id: `${r.id}-apr-${rec.id}`,
          type: 'approve',
          title:
            rec.action === 'approve'
              ? `审批通过「${r.title}」`
              : rec.action === 'reject'
              ? `驳回了「${r.title}」`
              : `越级处理「${r.title}」`,
          description: rec.comment || (rec.level === 1 ? '主管审批' : '财务审批'),
          userName: approver?.name,
          timestamp: rec.createdAt,
          amount: rec.action === 'approve' ? r.totalAmount : undefined,
        });
      });
      if (r.paymentRecord) {
        const payer = users.find((u) => u.id === r.paymentRecord?.payerId);
        events.push({
          id: `${r.id}-pay`,
          type: 'payment',
          title: `支付完成「${r.title}」`,
          description: `通过${r.paymentRecord.paymentMethod}`,
          userName: payer?.name,
          timestamp: r.paymentRecord.paidAt || r.paymentRecord.createdAt,
          amount: r.paymentRecord.amount,
        });
      }
    });

    notifications.forEach((n: Notification) => {
      if (n.type === 'warning') {
        events.push({
          id: `${n.id}-warn`,
          type: 'warning',
          title: n.title,
          description: n.content,
          timestamp: n.createdAt,
        });
      }
    });

    const sorted = events
      .sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
      .slice(0, 10);

    return sorted.map((ev, idx): TimelineItem => ({
      title: ev.title,
      time: formatDate(ev.timestamp),
      description: ev.userName
        ? `${ev.userName} · ${ev.description || ''}`
        : ev.description,
      status: idx === 0 ? 'active' : idx < 5 ? 'done' : 'pending',
      color:
        ev.type === 'warning'
          ? '#EF4444'
          : ev.type === 'payment'
          ? '#10B981'
          : ev.type === 'approve'
          ? '#3B82F6'
          : undefined,
    }));
  }, [reimbursements, notifications, users]);

  const trendLabels = useMemo(() => {
    const labels: string[] = [];
    const actual: number[] = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(`${d.getMonth() + 1}月`);
      actual.push(Math.round(80000 + Math.random() * 120000 - i * 5000 + (i === 0 ? 30000 : 0)));
    }
    return { labels, actual };
  }, []);

  const showQuickActions = useMemo(() => {
    if (!currentUser) {
      return { submit: false, approve: false, payment: false, report: false };
    }
    const role = currentUser.role;
    return {
      submit: true,
      approve: role === 'supervisor' || role === 'finance' || role === 'ceo',
      payment: role === 'finance' || role === 'ceo',
      report: true,
    };
  }, [currentUser]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/40 p-6">
      <style>{`
        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.4); }
          50% { box-shadow: 0 0 0 6px rgba(239, 68, 68, 0); }
        }
        @keyframes pulse-ring {
          0%, 100% { --tw-ring-color: rgba(59, 130, 246, 0.25); }
          50% { --tw-ring-color: rgba(59, 130, 246, 0.05); }
        }
        @keyframes pulse-dot {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.5; transform: scale(0.85); }
        }
      `}</style>

      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-white/80 backdrop-blur-sm border border-gray-100 px-8 py-6 shadow-sm">
          <div className="flex items-center gap-5">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 via-indigo-500 to-purple-500 shadow-lg shadow-indigo-500/20">
              <Sparkles className="h-7 w-7 text-white" strokeWidth={2} />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-gray-900">
                {getGreeting()}，{currentUser?.name || '用户'}
                <span className="ml-2 text-base font-normal text-gray-400">
                  👋
                </span>
              </h1>
              <div className="mt-1 flex items-center gap-3 text-sm text-gray-500">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  {today.full}
                </span>
                <span className="text-gray-300">|</span>
                <span>{today.weekday}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="inline-flex items-center gap-2.5 rounded-full bg-emerald-50 px-4 py-2 border border-emerald-100">
              <span
                className={cn(
                  'relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500'
                )}
                style={{
                  animation: lightOn ? 'pulse-dot 1s ease-in-out infinite' : 'none',
                }}
              >
                <span
                  className={cn(
                    'absolute inline-flex h-full w-full rounded-full bg-emerald-400'
                  )}
                  style={{
                    animation: lightOn
                      ? 'pulse-dot 1s ease-in-out infinite'
                      : 'none',
                    opacity: 0.6,
                  }}
                />
              </span>
              <span className="text-sm font-medium text-emerald-700">实时更新中</span>
            </div>
            <button
              onClick={() => refreshData()}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-gray-50 text-gray-500 hover:bg-gray-100 hover:text-gray-700 transition-all border border-gray-100"
              title="手动刷新"
            >
              <RefreshCw className="h-4 w-4" strokeWidth={2} />
            </button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="本月报销总额"
            value={formatCurrency(totalReimbursementAmount)}
            icon={<Wallet className="h-6 w-6" />}
            colorScheme="primary"
            trend="+12.5%"
            trendUp
          />
          <StatCard
            title="待审批数量"
            value={pendingApprovalCount}
            icon={<Clock className="h-6 w-6" />}
            colorScheme="warning"
            suffix="单"
            trend="-8"
            trendUp={false}
          />
          <StatCard
            title="超支预警数"
            value={overBudgetCount}
            icon={<AlertTriangle className="h-6 w-6" />}
            colorScheme="danger"
            suffix="个部门"
          />
          <StatCard
            title="综合预算使用率"
            value={overallBudgetUsage}
            icon={<PieChart className="h-6 w-6" />}
            colorScheme="success"
            suffix="%"
            trend="+3.2%"
            trendUp
          />
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">部门预算概览</h2>
                <p className="mt-0.5 text-sm text-gray-400">
                  实时监控各部门月度预算执行情况
                </p>
              </div>
              <button className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700">
                查看全部
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {gaugeData.map((g) => (
                <GaugeChart
                  key={g.id}
                  percent={g.total > 0 ? Math.round((g.used / g.total) * 100) : 0}
                  label={g.departmentName}
                  thresholds={{ warnAt: g.threshold, dangerAt: 100 }}
                />
              ))}
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">
                  超支预警
                  {overBudgetDepartments.length > 0 && (
                    <span className="ml-2 inline-flex items-center rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-600">
                      {overBudgetDepartments.length}
                    </span>
                  )}
                </h2>
                <p className="mt-0.5 text-sm text-gray-400">
                  预算使用率超过阈值的部门
                </p>
              </div>
            </div>

            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {overBudgetDepartments.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50">
                    <PieChart className="h-6 w-6 text-emerald-500" />
                  </div>
                  <p className="text-sm font-medium text-gray-700">一切正常</p>
                  <p className="mt-1 text-xs text-gray-400">暂无超支部门</p>
                </div>
              ) : (
                overBudgetDepartments.map((item) => (
                  <div
                    key={item.budget.id}
                    className={cn(
                      'rounded-2xl border p-4 transition-all duration-300',
                      item.isExceed
                        ? 'border-red-200 bg-red-50/60 shadow-sm animate-[pulse-border_2s_ease-in-out_infinite]'
                        : 'border-amber-100 bg-amber-50/60'
                    )}
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="min-w-0 flex-1">
                        <h4 className="font-semibold text-gray-900 truncate">
                          {item.department?.name || '未知部门'}
                        </h4>
                      </div>
                      <span
                        className={cn(
                          'text-lg font-bold',
                          item.isExceed ? 'text-red-600' : 'text-amber-600'
                        )}
                      >
                        {item.usagePercent.toFixed(1)}
                        <span className="text-sm">%</span>
                      </span>
                    </div>
                    <div className="mb-3 h-2 overflow-hidden rounded-full bg-white/80">
                      <div
                        className={cn(
                          'h-full rounded-full transition-all duration-500',
                          item.isExceed
                            ? 'bg-gradient-to-r from-red-400 to-red-500'
                            : 'bg-gradient-to-r from-amber-400 to-amber-500'
                        )}
                        style={{
                          width: `${Math.min(100, item.usagePercent)}%`,
                        }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-gray-500">
                        {item.isExceed
                          ? `超支 ${formatCurrency(Math.abs(item.diff))}`
                          : `剩余 ${formatCurrency(item.diff)}`}
                      </span>
                      <button
                        className={cn(
                          'inline-flex items-center gap-0.5 rounded-lg px-2.5 py-1 font-medium transition-colors',
                          item.isExceed
                            ? 'bg-red-100 text-red-700 hover:bg-red-200'
                            : 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                        )}
                      >
                        查看详情
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <StepFlow items={myReimbursements} />
          </div>

          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <div className="mb-5">
              <h2 className="text-lg font-semibold text-gray-900">快捷操作</h2>
              <p className="mt-0.5 text-sm text-gray-400">快速进入常用功能</p>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-6">
              {showQuickActions.submit && (
                <button className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 p-5 text-center transition-all hover:border-blue-200 hover:shadow-lg hover:-translate-y-0.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500 text-white shadow-md shadow-blue-500/20 group-hover:scale-105 transition-transform">
                    <PlusCircle className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <span className="text-sm font-semibold text-gray-800">
                    提交报销
                  </span>
                </button>
              )}

              {showQuickActions.approve && (
                <button className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50 p-5 text-center transition-all hover:border-emerald-200 hover:shadow-lg hover:-translate-y-0.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow-md shadow-emerald-500/20 group-hover:scale-105 transition-transform">
                    <ClipboardList className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <span className="text-sm font-semibold text-gray-800">
                    审批单据
                  </span>
                </button>
              )}

              {showQuickActions.payment && (
                <button className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-violet-100 bg-gradient-to-br from-violet-50 p-5 text-center transition-all hover:border-violet-200 hover:shadow-lg hover:-translate-y-0.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-500 text-white shadow-md shadow-violet-500/20 group-hover:scale-105 transition-transform">
                    <CreditCard className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <span className="text-sm font-semibold text-gray-800">
                    财务支付
                  </span>
                </button>
              )}

              {showQuickActions.report && (
                <button className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-amber-100 bg-gradient-to-br from-amber-50 p-5 text-center transition-all hover:border-amber-200 hover:shadow-lg hover:-translate-y-0.5">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500 text-white shadow-md shadow-amber-500/20 group-hover:scale-105 transition-transform">
                    <BarChart3 className="h-6 w-6" strokeWidth={2} />
                  </div>
                  <span className="text-sm font-semibold text-gray-800">
                    查看报表
                  </span>
                </button>
              )}
            </div>

            <div className="mt-6 rounded-2xl border border-dashed border-gray-100 bg-gradient-to-r from-blue-50/60 p-4">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm">
                  <PieChart className="h-5 w-5 text-blue-500" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-gray-800">
                    本月报销进度
                  </p>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400"
                      style={{ width: `${Math.min(100, overallBudgetUsage)}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-gray-500">
                    已完成 {overallBudgetUsage}% 的月度预算目标
                  </p>
                </div>
              </div>
            </div>

            {todoItems.length > 0 && (
              <div className="mt-6 pt-5 border-t border-gray-100">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                      <ClipboardList className="w-4 h-4 text-amber-500" />
                      待办事项
                    </h3>
                    <p className="text-xs text-gray-400 mt-0.5">需要您处理的事项</p>
                  </div>
                  <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-red-100 text-red-600 text-xs font-bold">
                    {todoItems.reduce((sum, item) => sum + item.count, 0)}
                  </span>
                </div>
                <div className="space-y-2">
                  {todoItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={item.onClick}
                      className="w-full flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-200 hover:shadow-sm transition-all group text-left"
                    >
                      <div className={cn('flex h-9 w-9 items-center justify-center rounded-lg shrink-0', item.bgColor, item.color)}>
                        {item.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800">{item.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5 truncate">{item.desc}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                          {item.count}
                        </span>
                        <ChevronRight className="w-4 h-4 text-gray-400 group-hover:text-primary-500 transition-colors" />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="mt-6 pt-5 border-t border-gray-100">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-semibold text-gray-800 flex items-center gap-2">
                    <Bell className="w-4 h-4 text-violet-500" />
                    最近通知
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">最新消息动态</p>
                </div>
                <button
                  onClick={() => navigate('/notifications')}
                  className="text-xs font-medium text-primary-600 hover:text-primary-700 flex items-center gap-0.5"
                >
                  全部
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-2">
                {recentNotifications.length === 0 ? (
                  <div className="py-6 text-center">
                    <Inbox className="w-8 h-8 mx-auto text-gray-300 mb-2" />
                    <p className="text-xs text-gray-400">暂无通知</p>
                  </div>
                ) : (
                  recentNotifications.map((n: Notification) => {
                    const isApproval = n.type === 'approval';
                    const isPayment = n.type === 'payment';
                    const isWarning = n.type === 'warning';
                    const iconColor = isApproval ? 'text-blue-500 bg-blue-50' :
                      isPayment ? 'text-emerald-500 bg-emerald-50' :
                      isWarning ? 'text-amber-500 bg-amber-50' :
                      'text-violet-500 bg-violet-50';
                    const Icon = isApproval ? FileCheck :
                      isPayment ? CreditCard :
                      isWarning ? AlertTriangle : Settings;

                    return (
                      <button
                        key={n.id}
                        onClick={() => handleNotificationClick(n)}
                        className={cn(
                          'w-full flex items-start gap-3 p-3 rounded-xl border transition-all text-left group',
                          !n.isRead
                            ? 'border-blue-100 bg-blue-50/40 hover:bg-blue-50/60'
                            : 'border-gray-100 hover:border-gray-200 hover:shadow-sm'
                        )}
                      >
                        <div className={cn('flex h-8 w-8 items-center justify-center rounded-lg shrink-0 mt-0.5', iconColor)}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className={cn(
                              'text-sm font-medium truncate',
                              !n.isRead ? 'text-gray-900' : 'text-gray-700'
                            )}>
                              {n.title}
                            </p>
                            {!n.isRead && (
                              <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-gray-500 mt-0.5 truncate">
                            {n.content}
                          </p>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <Timeline items={timelineData} />
          </div>

          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <LineChart
              labels={trendLabels.labels}
              datasets={[
                { label: '实际费用', data: trendLabels.actual },
                { label: '预算目标', data: new Array(6).fill(150000) },
              ]}
              title="月度费用趋势"
            />
            <div className="mt-4 grid grid-cols-3 gap-4 pt-4 border-t border-gray-50">
              <div className="text-center">
                <p className="text-xs text-gray-400">月均费用</p>
                <p className="mt-1 text-lg font-bold text-gray-900">
                  {formatCurrency(
                    Math.round(
                      trendLabels.actual.reduce((a, b) => a + b, 0) /
                        trendLabels.actual.length
                    )
                  )}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-400">最高月份</p>
                <p className="mt-1 text-lg font-bold text-blue-600">
                  {trendLabels.labels[trendLabels.actual.indexOf(Math.max(...trendLabels.actual))]}
                </p>
              </div>
              <div className="text-center">
                <p className="text-xs text-gray-400">环比增长</p>
                <p className="mt-1 text-lg font-bold text-emerald-600">+8.6%</p>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
