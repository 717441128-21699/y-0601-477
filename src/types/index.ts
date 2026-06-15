export type UserRole = 'employee' | 'supervisor' | 'finance' | 'ceo';

export type ReimbursementStatus =
  | 'draft'
  | 'submitted'
  | 'approving'
  | 'approved'
  | 'rejected'
  | 'paid';

export type PaymentStatus = 'pending' | 'processing' | 'paid' | 'failed';

export type ApprovalAction = 'approve' | 'reject' | 'escalate' | 'submit';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  departmentId: string;
  avatar?: string;
  createdAt: string;
}

export interface Department {
  id: string;
  name: string;
  managerId: string;
  monthlyBudget: number;
}

export interface Budget {
  id: string;
  departmentId: string;
  year: number;
  month: number;
  amount: number;
  used: number;
  threshold: number;
}

export interface ExpenseType {
  id: string;
  name: string;
  category: string;
  defaultTaxRate: number;
  requiresInvoice: boolean;
}

export interface Invoice {
  id: string;
  reimbursementId: string;
  invoiceNumber: string;
  invoiceCode: string;
  amount: number;
  taxRate: number;
  taxAmount: number;
  vendor: string;
  invoiceDate: string;
  isVerified: boolean;
  isDuplicate: boolean;
  verifyStatus: 'pending' | 'verified' | 'failed';
}

export interface ApprovalRecord {
  id: string;
  reimbursementId: string;
  approverId: string;
  level: 1 | 2 | 3;
  action: ApprovalAction;
  comment: string;
  isAutoEscalated: boolean;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  reimbursementId: string;
  payerId: string;
  amount: number;
  paymentMethod: string;
  status: PaymentStatus;
  transactionId?: string;
  remark?: string;
  dueDate: string;
  paidAt?: string;
  createdAt: string;
}

export interface Reimbursement {
  id: string;
  title: string;
  applicantId: string;
  departmentId: string;
  expenseTypeId: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  status: ReimbursementStatus;
  approvalLevel: 0 | 1 | 2;
  overBudget: boolean;
  reason: string;
  rejectionReason?: string;
  submittedAt?: string;
  createdAt: string;
  updatedAt: string;
  invoices: Invoice[];
  approvalRecords: ApprovalRecord[];
  paymentRecord?: PaymentRecord;
}

export interface Notification {
  id: string;
  userId: string;
  type: 'approval' | 'payment' | 'warning' | 'system';
  title: string;
  content: string;
  relatedId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface VerifyResult {
  passed: boolean;
  errors: string[];
  warnings: string[];
}
