import {
  Reimbursement,
  Budget,
  Department,
  Notification,
  UserRole,
  User,
} from '@/types';
import { formatCurrency, formatHoursAgo } from '@/utils/formatters';
import { getBudgetWarningDepartments } from './budgetService';

export interface DashboardStats {
  totalAmount: number;
  pendingCount: number;
  warningCount: number;
  avgUsage: number;
}

export function getDashboardStats(
  userId: string,
  role: UserRole,
  reimbursements: Reimbursement[],
  budgets: Budget[],
  departments: Department[]
): DashboardStats {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  let filteredReimbs: Reimbursement[];

  switch (role) {
    case 'employee':
      filteredReimbs = reimbursements.filter((r) => r.applicantId === userId);
      break;
    case 'supervisor': {
      const deptId = departments.find(
        (d) => d.managerId === userId
      )?.id;
      if (deptId) {
        filteredReimbs = reimbursements.filter((r) => r.departmentId === deptId);
      } else {
        filteredReimbs = reimbursements.filter((r) => r.applicantId === userId);
      }
      break;
    }
    case 'finance':
    case 'ceo':
    default:
      filteredReimbs = reimbursements;
      break;
  }

  const monthReimbs = filteredReimbs.filter((r) => {
    const date = new Date(r.submittedAt || r.createdAt);
    return date.getFullYear() === currentYear && date.getMonth() + 1 === currentMonth;
  });

  const totalAmount = monthReimbs.reduce((sum, r) => sum + r.totalAmount, 0);

  const pendingStatuses: Array<Reimbursement['status']> = [
    'submitted',
    'approving',
  ];
  let pendingCount = 0;
  if (role === 'employee') {
    pendingCount = filteredReimbs.filter((r) =>
      pendingStatuses.includes(r.status)
    ).length;
  } else {
    pendingCount = reimbursements.filter((r) =>
      pendingStatuses.includes(r.status)
    ).length;
  }

  const warnings = getBudgetWarningDepartments(budgets, departments);
  const warningCount = warnings.length;

  const validBudgets = budgets.filter((b) => b.amount > 0);
  const avgUsage =
    validBudgets.length > 0
      ? Math.round(
          (validBudgets.reduce((sum, b) => sum + (b.used / b.amount) * 100, 0) /
            validBudgets.length) *
            10
        ) / 10
      : 0;

  return {
    totalAmount: Math.round(totalAmount * 100) / 100,
    pendingCount,
    warningCount,
    avgUsage,
  };
}

export interface TimelineActivity {
  id: string;
  type:
    | 'reimb_created'
    | 'reimb_submitted'
    | 'reimb_approved'
    | 'reimb_rejected'
    | 'reimb_paid'
    | 'notification'
    | 'budget_warning';
  title: string;
  content: string;
  timestamp: string;
  relatedId?: string;
  amount?: number;
  icon?: string;
  color?: string;
}

export function getRecentActivities(
  reimbursements: Reimbursement[],
  notifications: Notification[],
  limit: number = 20
): TimelineActivity[] {
  const activities: TimelineActivity[] = [];

  reimbursements.forEach((r) => {
    if (r.createdAt) {
      activities.push({
        id: `${r.id}-created`,
        type: 'reimb_created',
        title: '报销单创建',
        content: `创建了【${r.title}】，金额 ${formatCurrency(r.totalAmount)}`,
        timestamp: r.createdAt,
        relatedId: r.id,
        amount: r.totalAmount,
        icon: '📝',
        color: '#6366f1',
      });
    }

    if (r.submittedAt) {
      activities.push({
        id: `${r.id}-submitted`,
        type: 'reimb_submitted',
        title: '报销单提交',
        content: `提交了【${r.title}】进入审批流程`,
        timestamp: r.submittedAt,
        relatedId: r.id,
        icon: '📤',
        color: '#3b82f6',
      });
    }

    r.approvalRecords.forEach((ap, idx) => {
      if (ap.action === 'approve') {
        activities.push({
          id: `${r.id}-ap-${idx}`,
          type: 'reimb_approved',
          title: `审批通过（${ap.level}级）`,
          content: `【${r.title}】${ap.comment || '审批通过'}`,
          timestamp: ap.createdAt,
          relatedId: r.id,
          icon: '✅',
          color: '#22c55e',
        });
      } else if (ap.action === 'reject') {
        activities.push({
          id: `${r.id}-rj-${idx}`,
          type: 'reimb_rejected',
          title: `审批驳回（${ap.level}级）`,
          content: `【${r.title}】${ap.comment || '审批驳回'}`,
          timestamp: ap.createdAt,
          relatedId: r.id,
          icon: '❌',
          color: '#ef4444',
        });
      } else if (ap.action === 'escalate') {
        activities.push({
          id: `${r.id}-es-${idx}`,
          type: 'notification',
          title: '审批越级',
          content: `【${r.title}】${ap.comment || '自动越级处理'}`,
          timestamp: ap.createdAt,
          relatedId: r.id,
          icon: '⚠️',
          color: '#f59e0b',
        });
      }
    });

    if (r.paymentRecord && r.status === 'paid') {
      activities.push({
        id: `${r.id}-paid`,
        type: 'reimb_paid',
        title: '报销款已支付',
        content: `【${r.title}】支付完成，${formatCurrency(r.paymentRecord.amount)}`,
        timestamp: r.paymentRecord.paidAt || r.updatedAt,
        relatedId: r.id,
        amount: r.paymentRecord.amount,
        icon: '💰',
        color: '#10b981',
      });
    }
  });

  notifications.forEach((n) => {
    const notifColor =
      n.type === 'warning'
        ? '#f59e0b'
        : n.type === 'approval'
        ? '#3b82f6'
        : n.type === 'payment'
        ? '#10b981'
        : '#6b7280';

    const notifIcon =
      n.type === 'warning'
        ? '⚠️'
        : n.type === 'approval'
        ? '📋'
        : n.type === 'payment'
        ? '💳'
        : '🔔';

    activities.push({
      id: `${n.id}-notif`,
      type: 'notification',
      title: n.title,
      content: n.content,
      timestamp: n.createdAt,
      relatedId: n.relatedId,
      icon: notifIcon,
      color: notifColor,
    });
  });

  activities.sort(
    (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
  );

  return activities.slice(0, limit);
}

export interface MonthlyTrendItem {
  month: string;
  monthLabel: string;
  amount: number;
  count: number;
  avgAmount: number;
}

export function getMonthlyTrend(
  reimbursements: Reimbursement[],
  months: number = 6
): MonthlyTrendItem[] {
  const now = new Date();
  const result: MonthlyTrendItem[] = [];

  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const year = date.getFullYear();
    const month = date.getMonth() + 1;
    const monthStr = `${year}-${String(month).padStart(2, '0')}`;
    const monthLabel = `${year}年${month}月`;

    const monthReimbs = reimbursements.filter((r) => {
      const rd = new Date(r.submittedAt || r.createdAt);
      return rd.getFullYear() === year && rd.getMonth() + 1 === month;
    });

    const amount = monthReimbs.reduce((sum, r) => sum + r.totalAmount, 0);
    const count = monthReimbs.length;
    const avgAmount = count > 0 ? Math.round((amount / count) * 100) / 100 : 0;

    result.push({
      month: monthStr,
      monthLabel,
      amount: Math.round(amount * 100) / 100,
      count,
      avgAmount,
    });
  }

  return result;
}

export interface ProgressFlowItem {
  id: string;
  title: string;
  status: Reimbursement['status'];
  currentStep: number;
  totalSteps: number;
  steps: Array<{ label: string; status: 'done' | 'current' | 'pending' | 'rejected' }>;
  amount: number;
  updatedAt: string;
  updatedAtText: string;
}

const STATUS_STEPS = [
  { key: 'draft', label: '创建草稿' },
  { key: 'submitted', label: '提交申请' },
  { key: 'approving', label: '审批中' },
  { key: 'approved', label: '审批通过' },
  { key: 'paid', label: '支付完成' },
];

export function getMyProgressFlows(
  userId: string,
  reimbursements: Reimbursement[],
  limit: number = 5
): ProgressFlowItem[] {
  const myReimbs = reimbursements
    .filter((r) => r.applicantId === userId)
    .sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    )
    .slice(0, limit);

  return myReimbs.map((r) => {
    let currentStepIndex = 0;

    switch (r.status) {
      case 'draft':
        currentStepIndex = 0;
        break;
      case 'submitted':
        currentStepIndex = 1;
        break;
      case 'approving':
        currentStepIndex = 2 + (r.approvalLevel > 1 ? 0.5 : 0);
        break;
      case 'approved':
        currentStepIndex = 3;
        break;
      case 'paid':
        currentStepIndex = 4;
        break;
      case 'rejected':
        currentStepIndex = Math.max(1, Math.floor(r.approvalLevel));
        break;
      default:
        currentStepIndex = 0;
    }

    const steps = STATUS_STEPS.map((step, idx) => {
      let status: 'done' | 'current' | 'pending' | 'rejected' = 'pending';

      if (r.status === 'rejected') {
        const rejectIdx = Math.min(Math.max(r.approvalLevel, 1), 3);
        if (idx < rejectIdx) {
          status = 'done';
        } else if (idx === rejectIdx) {
          status = 'rejected';
        } else {
          status = 'pending';
        }
      } else {
        if (idx < Math.floor(currentStepIndex)) {
          status = 'done';
        } else if (idx === Math.floor(currentStepIndex)) {
          status = 'current';
        } else {
          status = 'pending';
        }
      }

      return {
        label: step.label,
        status,
      };
    });

    return {
      id: r.id,
      title: r.title,
      status: r.status,
      currentStep: Math.min(Math.ceil(currentStepIndex) + 1, STATUS_STEPS.length),
      totalSteps: STATUS_STEPS.length,
      steps,
      amount: r.totalAmount,
      updatedAt: r.updatedAt,
      updatedAtText: formatHoursAgo(r.updatedAt),
    };
  });
}
