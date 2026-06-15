import type { ExpenseType, ReimbursementStatus, UserRole, Department } from '../types';

export const EXPENSE_TYPES: ExpenseType[] = [
  {
    id: 'travel',
    name: '差旅',
    category: '运营成本',
    defaultTaxRate: 0.09,
    requiresInvoice: true,
  },
  {
    id: 'meal',
    name: '餐饮',
    category: '运营成本',
    defaultTaxRate: 0.06,
    requiresInvoice: true,
  },
  {
    id: 'office',
    name: '办公',
    category: '管理费用',
    defaultTaxRate: 0.13,
    requiresInvoice: true,
  },
  {
    id: 'transport',
    name: '交通',
    category: '运营成本',
    defaultTaxRate: 0.09,
    requiresInvoice: true,
  },
  {
    id: 'communication',
    name: '通讯',
    category: '管理费用',
    defaultTaxRate: 0.06,
    requiresInvoice: true,
  },
  {
    id: 'meeting',
    name: '会议',
    category: '管理费用',
    defaultTaxRate: 0.06,
    requiresInvoice: true,
  },
  {
    id: 'training',
    name: '培训',
    category: '人力资源',
    defaultTaxRate: 0.06,
    requiresInvoice: true,
  },
  {
    id: 'other',
    name: '其他',
    category: '其他',
    defaultTaxRate: 0.06,
    requiresInvoice: false,
  },
];

export const DEPARTMENTS: Department[] = [
  { id: 'tech', name: '技术部', managerId: 'user-001', monthlyBudget: 50000 },
  { id: 'marketing', name: '市场部', managerId: 'user-002', monthlyBudget: 80000 },
  { id: 'finance', name: '财务部', managerId: 'user-003', monthlyBudget: 30000 },
  { id: 'hr', name: '人事部', managerId: 'user-004', monthlyBudget: 25000 },
  { id: 'sales', name: '销售部', managerId: 'user-005', monthlyBudget: 120000 },
  { id: 'operation', name: '运营部', managerId: 'user-006', monthlyBudget: 45000 },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  employee: '员工',
  supervisor: '部门主管',
  finance: '财务',
  ceo: '总经理',
};

export interface StatusConfig {
  label: string;
  color: string;
  bgColor: string;
}

export const STATUS_LABELS: Record<ReimbursementStatus, StatusConfig> = {
  draft: {
    label: '草稿',
    color: '#6B7280',
    bgColor: '#F3F4F6',
  },
  submitted: {
    label: '已提交',
    color: '#3B82F6',
    bgColor: '#DBEAFE',
  },
  approving: {
    label: '审批中',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
  },
  approved: {
    label: '已批准',
    color: '#10B981',
    bgColor: '#D1FAE5',
  },
  rejected: {
    label: '已拒绝',
    color: '#EF4444',
    bgColor: '#FEE2E2',
  },
  paid: {
    label: '已支付',
    color: '#8B5CF6',
    bgColor: '#EDE9FE',
  },
};

export const APPROVAL_TIMEOUT_HOURS = 48;

export const PAYMENT_TIMEOUT_HOURS = 72;
