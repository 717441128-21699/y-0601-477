import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { User, Department, Budget, Reimbursement, Notification, Invoice, ExpenseType, ApprovalRecord, PaymentRecord } from '@/types';

const now = new Date().toISOString();
const currentYear = new Date().getFullYear();
const currentMonth = new Date().getMonth() + 1;

const mockDepartments: Department[] = [
  { id: 'dept-001', name: '技术研发部', managerId: 'user-002', monthlyBudget: 150000 },
  { id: 'dept-002', name: '市场营销部', managerId: 'user-003', monthlyBudget: 100000 },
  { id: 'dept-003', name: '财务管理部', managerId: 'user-004', monthlyBudget: 50000 },
  { id: 'dept-004', name: '人力资源部', managerId: 'user-005', monthlyBudget: 30000 },
];

const mockUsers: User[] = [
  { id: 'user-001', name: '张小明', email: 'zhangsan@company.com', role: 'employee', departmentId: 'dept-001', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Zhang', createdAt: now },
  { id: 'user-002', name: '李主管', email: 'lisi@company.com', role: 'supervisor', departmentId: 'dept-001', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Li', createdAt: now },
  { id: 'user-003', name: '王经理', email: 'wangwu@company.com', role: 'supervisor', departmentId: 'dept-002', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Wang', createdAt: now },
  { id: 'user-004', name: '赵财务', email: 'zhaoliu@company.com', role: 'finance', departmentId: 'dept-003', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Zhao', createdAt: now },
  { id: 'user-005', name: '钱人事', email: 'qianqi@company.com', role: 'employee', departmentId: 'dept-004', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Qian', createdAt: now },
  { id: 'user-006', name: '孙总', email: 'sunzong@company.com', role: 'ceo', departmentId: 'dept-001', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Sun', createdAt: now },
  { id: 'user-007', name: '周员工', email: 'zhouba@company.com', role: 'employee', departmentId: 'dept-002', avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Zhou', createdAt: now },
];

const mockBudgets: Budget[] = [
  { id: 'budget-001', departmentId: 'dept-001', year: currentYear, month: currentMonth, amount: 150000, used: 87500, threshold: 80 },
  { id: 'budget-002', departmentId: 'dept-002', year: currentYear, month: currentMonth, amount: 100000, used: 45000, threshold: 80 },
  { id: 'budget-003', departmentId: 'dept-003', year: currentYear, month: currentMonth, amount: 50000, used: 12000, threshold: 80 },
  { id: 'budget-004', departmentId: 'dept-004', year: currentYear, month: currentMonth, amount: 30000, used: 8000, threshold: 80 },
];

const mockExpenseTypes: ExpenseType[] = [
  { id: 'exp-001', name: '差旅交通', category: '差旅', defaultTaxRate: 0.09, requiresInvoice: true },
  { id: 'exp-002', name: '酒店住宿', category: '差旅', defaultTaxRate: 0.06, requiresInvoice: true },
  { id: 'exp-003', name: '餐饮招待', category: '招待', defaultTaxRate: 0.06, requiresInvoice: true },
  { id: 'exp-004', name: '办公用品', category: '办公', defaultTaxRate: 0.13, requiresInvoice: true },
  { id: 'exp-005', name: '培训费用', category: '培训', defaultTaxRate: 0.06, requiresInvoice: true },
];

const createMockInvoices = (reimbursementId: string, count: number): Invoice[] => {
  const invoices: Invoice[] = [];
  for (let i = 0; i < count; i++) {
    invoices.push({
      id: `inv-${reimbursementId}-${i + 1}`,
      reimbursementId,
      invoiceNumber: `INV${Date.now()}${i}${Math.floor(Math.random() * 1000)}`,
      invoiceCode: `CODE${Math.floor(Math.random() * 100000)}`,
      amount: Math.floor(Math.random() * 5000) + 100,
      taxRate: 0.06,
      taxAmount: 0,
      vendor: ['供应商A', '供应商B', '供应商C'][i % 3],
      invoiceDate: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      isVerified: Math.random() > 0.2,
      isDuplicate: false,
      verifyStatus: Math.random() > 0.2 ? 'verified' : 'pending',
    });
  }
  return invoices;
};

const mockReimbursements: Reimbursement[] = [
  {
    id: 'reimb-001', title: '北京出差差旅费', applicantId: 'user-001', departmentId: 'dept-001',
    expenseTypeId: 'exp-001', amount: 8500, taxAmount: 510, totalAmount: 9010,
    status: 'approving', approvalLevel: 1, overBudget: false,
    reason: '参加技术峰会，往返机票+住宿',
    createdAt: now, updatedAt: now, submittedAt: now,
    invoices: createMockInvoices('reimb-001', 2),
    approvalRecords: [
      { id: 'apr-001', reimbursementId: 'reimb-001', approverId: 'user-002', level: 1, action: 'approve', comment: '同意', isAutoEscalated: false, createdAt: now }
    ],
  },
  {
    id: 'reimb-002', title: '客户招待费', applicantId: 'user-007', departmentId: 'dept-002',
    expenseTypeId: 'exp-003', amount: 3200, taxAmount: 192, totalAmount: 3392,
    status: 'submitted', approvalLevel: 0, overBudget: false,
    reason: '重要客户商务洽谈',
    createdAt: now, updatedAt: now, submittedAt: now,
    invoices: createMockInvoices('reimb-002', 1),
    approvalRecords: [],
  },
  {
    id: 'reimb-003', title: '办公用品采购', applicantId: 'user-001', departmentId: 'dept-001',
    expenseTypeId: 'exp-004', amount: 1800, taxAmount: 234, totalAmount: 2034,
    status: 'approved', approvalLevel: 2, overBudget: false,
    reason: '团队日常办公用品补充',
    createdAt: now, updatedAt: now, submittedAt: now,
    invoices: createMockInvoices('reimb-003', 1),
    approvalRecords: [
      { id: 'apr-002', reimbursementId: 'reimb-003', approverId: 'user-002', level: 1, action: 'approve', comment: '同意采购', isAutoEscalated: false, createdAt: now },
      { id: 'apr-003', reimbursementId: 'reimb-003', approverId: 'user-004', level: 2, action: 'approve', comment: '财务审核通过', isAutoEscalated: false, createdAt: now },
    ],
    paymentRecord: {
      id: 'pay-001', reimbursementId: 'reimb-003', payerId: 'user-004', amount: 2034,
      paymentMethod: '银行转账', status: 'pending', dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
      createdAt: now,
    },
  },
  {
    id: 'reimb-004', title: '培训课程费用', applicantId: 'user-005', departmentId: 'dept-004',
    expenseTypeId: 'exp-005', amount: 5600, taxAmount: 336, totalAmount: 5936,
    status: 'paid', approvalLevel: 2, overBudget: false,
    reason: 'HR专业技能培训认证',
    createdAt: now, updatedAt: now, submittedAt: now,
    invoices: createMockInvoices('reimb-004', 1),
    approvalRecords: [
      { id: 'apr-004', reimbursementId: 'reimb-004', approverId: 'user-003', level: 1, action: 'approve', comment: '同意', isAutoEscalated: false, createdAt: now },
      { id: 'apr-005', reimbursementId: 'reimb-004', approverId: 'user-004', level: 2, action: 'approve', comment: '通过', isAutoEscalated: false, createdAt: now },
    ],
    paymentRecord: {
      id: 'pay-002', reimbursementId: 'reimb-004', payerId: 'user-004', amount: 5936,
      paymentMethod: '银行转账', status: 'paid', transactionId: 'TXN202401001',
      dueDate: now, paidAt: now, remark: '已完成支付', createdAt: now,
    },
  },
  {
    id: 'reimb-005', title: '上海出差酒店住宿', applicantId: 'user-007', departmentId: 'dept-002',
    expenseTypeId: 'exp-002', amount: 12000, taxAmount: 720, totalAmount: 12720,
    status: 'rejected', approvalLevel: 1, overBudget: true,
    reason: '市场推广活动住宿',
    rejectionReason: '超出部门月度预算，请拆分报销或调整方案',
    createdAt: now, updatedAt: now, submittedAt: now,
    invoices: createMockInvoices('reimb-005', 3),
    approvalRecords: [
      { id: 'apr-006', reimbursementId: 'reimb-005', approverId: 'user-003', level: 1, action: 'reject', comment: '预算超标，请调整', isAutoEscalated: false, createdAt: now },
    ],
  },
];

const mockNotifications: Notification[] = [
  { id: 'notif-001', userId: 'user-002', type: 'approval', title: '待审批报销单', content: '张小明提交了北京出差差旅费报销申请，等待您审批', relatedId: 'reimb-001', isRead: false, createdAt: now },
  { id: 'notif-002', userId: 'user-002', type: 'approval', title: '待审批报销单', content: '张小明提交了办公用品采购报销申请，等待您审批', relatedId: 'reimb-003', isRead: true, createdAt: now },
  { id: 'notif-003', userId: 'user-004', type: 'approval', title: '财务审核待办', content: '办公用品采购报销已通过主管审批，等待财务审核', relatedId: 'reimb-003', isRead: false, createdAt: now },
  { id: 'notif-004', userId: 'user-001', type: 'system', title: '报销申请已提交', content: '您提交的北京出差差旅费报销单已提交成功，等待审批', relatedId: 'reimb-001', isRead: false, createdAt: now },
  { id: 'notif-005', userId: 'user-001', type: 'approval', title: '报销已通过', content: '您的办公用品采购报销已通过所有审批，等待支付', relatedId: 'reimb-003', isRead: true, createdAt: now },
  { id: 'notif-006', userId: 'user-007', type: 'warning', title: '报销被驳回', content: '您的上海出差酒店住宿报销被驳回，请查看原因后重新提交', relatedId: 'reimb-005', isRead: false, createdAt: now },
  { id: 'notif-007', userId: 'user-001', type: 'payment', title: '报销款已支付', content: '您的培训课程费用报销款已支付，请查收', relatedId: 'reimb-004', isRead: true, createdAt: now },
  { id: 'notif-008', userId: 'user-006', type: 'warning', title: '预算预警', content: '技术研发部本月预算使用率已达58%，请关注', relatedId: 'dept-001', isRead: false, createdAt: now },
];

interface AuthState {
  currentUser: User | null;
  isAuthenticated: boolean;
  login: (email: string, role?: string) => boolean;
  logout: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isAuthenticated: false,
      login: (email, role) => {
        const users = useDataStore.getState().users;
        let user = users.find(u => u.email === email);
        if (!user && role) {
          user = users.find(u => u.role === role) || null;
        }
        if (user) {
          set({ currentUser: user, isAuthenticated: true });
          return true;
        }
        return false;
      },
      logout: () => {
        set({ currentUser: null, isAuthenticated: false });
      },
    }),
    {
      name: 'auth-storage',
    }
  )
);

interface DataState {
  users: User[];
  departments: Department[];
  budgets: Budget[];
  reimbursements: Reimbursement[];
  notifications: Notification[];
  invoices: Invoice[];
  expenseTypes: ExpenseType[];
  loading: boolean;
  initData: () => void;
  refreshData: () => void;
  addReimbursement: (reimbursement: Omit<Reimbursement, 'id' | 'createdAt' | 'updatedAt'>) => Reimbursement;
  updateReimbursement: (id: string, updates: Partial<Reimbursement>) => Reimbursement | null;
  addInvoiceToLibrary: (invoice: Invoice) => void;
  processApproval: (
    reimbursementId: string,
    approverId: string,
    action: 'approve' | 'reject',
    level: 1 | 2 | 3,
    comment: string,
    rejectionReason?: string
  ) => { success: boolean; updatedReimbursement?: Reimbursement; message: string };
  processPayment: (
    reimbursementId: string,
    payerId: string,
    paymentMethod: string,
    remark?: string
  ) => { success: boolean; updatedReimbursement?: Reimbursement; message: string };
  escalateApproval: (
    reimbursementId: string,
    currentApproverId: string,
    reason: string
  ) => { success: boolean; updatedReimbursement?: Reimbursement; message: string };
}

export const useDataStore = create<DataState>()(
  persist(
    (set, get) => ({
      users: [],
      departments: [],
      budgets: [],
      reimbursements: [],
      notifications: [],
      invoices: [],
      expenseTypes: [],
      loading: true,
      initData: () => {
        const currentState = get();
        if (currentState.users.length === 0) {
          set({
            users: mockUsers,
            departments: mockDepartments,
            budgets: mockBudgets,
            reimbursements: mockReimbursements,
            notifications: mockNotifications,
            invoices: mockReimbursements.flatMap(r => r.invoices),
            expenseTypes: mockExpenseTypes,
            loading: false,
          });
        } else {
          set({ loading: false });
        }
      },
      refreshData: () => {
        const state = get();
        const updatedReimbursements = state.reimbursements.map(r => {
          const rand = Math.random();
          if (r.status === 'submitted' && rand < 0.3) {
            return { ...r, status: 'approving' as const, approvalLevel: 1 as 0 | 1 | 2, updatedAt: new Date().toISOString() };
          }
          if (r.status === 'approving' && r.approvalLevel === 1 && rand < 0.25) {
            return { ...r, approvalLevel: 2 as 0 | 1 | 2, updatedAt: new Date().toISOString() };
          }
          if (r.status === 'approving' && r.approvalLevel === 2 && rand < 0.2) {
            return { ...r, status: 'approved' as const, updatedAt: new Date().toISOString() };
          }
          if (r.status === 'approved' && r.paymentRecord?.status === 'pending' && rand < 0.15) {
            return {
              ...r,
              status: 'paid' as const,
              paymentRecord: {
                ...r.paymentRecord,
                status: 'paid' as const,
                paidAt: new Date().toISOString(),
                transactionId: `TXN${Date.now()}`,
              },
              updatedAt: new Date().toISOString(),
            };
          }
          return r;
        });

        const updatedBudgets = state.budgets.map(b => {
          const delta = Math.floor((Math.random() - 0.3) * 2000);
          const newUsed = Math.max(0, Math.min(b.amount, b.used + delta));
          return { ...b, used: newUsed };
        });

        set({
          reimbursements: updatedReimbursements,
          budgets: updatedBudgets,
        });
      },

      addReimbursement: (reimbursementData) => {
        const now = new Date().toISOString();
        const newReimbursement: Reimbursement = {
          ...reimbursementData,
          id: `reimb-${Date.now()}`,
          createdAt: now,
          updatedAt: now,
        };
        
        const newInvoices = newReimbursement.invoices.map(inv => ({
          ...inv,
          id: `inv-${newReimbursement.id}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
          reimbursementId: newReimbursement.id,
        }));
        newReimbursement.invoices = newInvoices;

        set(state => ({
          reimbursements: [newReimbursement, ...state.reimbursements],
          invoices: [...newInvoices, ...state.invoices],
        }));

        return newReimbursement;
      },

      updateReimbursement: (id, updates) => {
        let updatedReimbursement: Reimbursement | null = null;
        
        set(state => {
          const updatedReimbursements = state.reimbursements.map(r => {
            if (r.id === id) {
              updatedReimbursement = {
                ...r,
                ...updates,
                updatedAt: new Date().toISOString(),
              };
              return updatedReimbursement;
            }
            return r;
          });
          return { reimbursements: updatedReimbursements };
        });

        return updatedReimbursement;
      },

      addInvoiceToLibrary: (invoice) => {
        set(state => ({
          invoices: [invoice, ...state.invoices],
        }));
      },

      processApproval: (reimbursementId, approverId, action, level, comment, rejectionReason) => {
        const state = get();
        const reimbursement = state.reimbursements.find(r => r.id === reimbursementId);
        
        if (!reimbursement) {
          return { success: false, message: '报销单不存在' };
        }

        const now = new Date().toISOString();
        const approvalRecord: ApprovalRecord = {
          id: `apr-${Date.now()}`,
          reimbursementId,
          approverId,
          level,
          action,
          comment,
          isAutoEscalated: false,
          createdAt: now,
        };

        let updates: Partial<Reimbursement> = {
          approvalRecords: [...reimbursement.approvalRecords, approvalRecord],
        };

        if (action === 'reject') {
          updates.status = 'rejected';
          updates.rejectionReason = rejectionReason || comment;
          
          useBudgetStore.getState().updateBudgetUsage(reimbursement.departmentId, reimbursement.totalAmount, true);
          
          useNotificationStore.getState().addNotification({
            userId: reimbursement.applicantId,
            type: 'warning',
            title: '报销被驳回',
            content: `您的报销单「${reimbursement.title}」已被驳回，原因：${rejectionReason || comment}`,
            relatedId: reimbursementId,
          });
        } else if (action === 'approve') {
          const dept = state.departments.find(d => d.id === reimbursement.departmentId);
          const needsLevel3 = reimbursement.overBudget;
          const maxLevel = needsLevel3 ? 3 : 2;

          if (level >= maxLevel) {
            updates.status = 'approved';
            updates.approvalLevel = level as 0 | 1 | 2;
            
            const paymentRecord: PaymentRecord = {
              id: `pay-${Date.now()}`,
              reimbursementId,
              payerId: 'user-004',
              amount: reimbursement.totalAmount,
              paymentMethod: '银行转账',
              status: 'pending',
              dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
              createdAt: now,
            };
            updates.paymentRecord = paymentRecord;
            
            useNotificationStore.getState().addNotification({
              userId: 'user-004',
              type: 'payment',
              title: '待支付报销单',
              content: `报销单「${reimbursement.title}」已通过所有审批，等待支付`,
              relatedId: reimbursementId,
            });
            
            useNotificationStore.getState().addNotification({
              userId: reimbursement.applicantId,
              type: 'approval',
              title: '报销已通过',
              content: `您的报销单「${reimbursement.title}」已通过所有审批，等待支付`,
              relatedId: reimbursementId,
            });
          } else {
            updates.status = 'approving';
            updates.approvalLevel = (level + 1) as 0 | 1 | 2;
            
            let nextApproverId = '';
            if (level === 1 && dept) {
              nextApproverId = 'user-004';
            } else if (level === 2) {
              nextApproverId = 'user-006';
            }
            
            if (nextApproverId) {
              useNotificationStore.getState().addNotification({
                userId: nextApproverId,
                type: 'approval',
                title: '待审批报销单',
                content: `报销单「${reimbursement.title}」已通过上一级审批，等待您审批`,
                relatedId: reimbursementId,
              });
            }
          }
        }

        const updated = get().updateReimbursement(reimbursementId, updates);
        return { success: true, updatedReimbursement: updated || undefined, message: action === 'approve' ? '审批通过' : '已驳回' };
      },

      processPayment: (reimbursementId, payerId, paymentMethod, remark) => {
        const state = get();
        const reimbursement = state.reimbursements.find(r => r.id === reimbursementId);
        
        if (!reimbursement) {
          return { success: false, message: '报销单不存在' };
        }

        if (!reimbursement.paymentRecord) {
          return { success: false, message: '该报销单尚未生成支付记录' };
        }

        const now = new Date().toISOString();
        const transactionId = `TXN${Date.now()}`;

        const updates: Partial<Reimbursement> = {
          status: 'paid',
          paymentRecord: {
            ...reimbursement.paymentRecord,
            payerId,
            paymentMethod,
            status: 'paid',
            transactionId,
            paidAt: now,
            remark: remark || '已完成支付',
          },
        };

        const financeDept = state.departments.find(d => d.id === 'dept-003');
        if (financeDept) {
          state.notifications
            .filter(n => 
              n.type === 'warning' && 
              n.title.includes('催办') && 
              n.relatedId === reimbursementId
            )
            .forEach(n => {
              useNotificationStore.getState().markAsRead(n.id);
            });
        }

        useBudgetStore.getState().updateBudgetUsage(reimbursement.departmentId, reimbursement.totalAmount);

        useNotificationStore.getState().addNotification({
          userId: reimbursement.applicantId,
          type: 'payment',
          title: '报销款已支付',
          content: `您的报销单「${reimbursement.title}」报销款已支付，金额：¥${reimbursement.totalAmount.toLocaleString()}`,
          relatedId: reimbursementId,
        });

        const updated = get().updateReimbursement(reimbursementId, updates);
        return { success: true, updatedReimbursement: updated || undefined, message: '支付成功' };
      },

      escalateApproval: (reimbursementId, currentApproverId, reason) => {
        const state = get();
        const reimbursement = state.reimbursements.find(r => r.id === reimbursementId);
        
        if (!reimbursement) {
          return { success: false, message: '报销单不存在' };
        }

        const now = new Date().toISOString();
        const currentLevel = reimbursement.approvalLevel;
        const maxLevel = reimbursement.overBudget ? 2 : 1;
        
        if (currentLevel >= maxLevel) {
          return { success: false, message: '已达最高审批级别' };
        }
        
        const newLevel = (currentLevel + 1) as 0 | 1 | 2;

        const approvalRecord: ApprovalRecord = {
          id: `apr-${Date.now()}`,
          reimbursementId,
          approverId: currentApproverId,
          level: currentLevel as 1 | 2 | 3,
          action: 'escalate',
          comment: reason,
          isAutoEscalated: true,
          createdAt: now,
        };

        const updates: Partial<Reimbursement> = {
          approvalLevel: newLevel,
          approvalRecords: [...reimbursement.approvalRecords, approvalRecord],
        };

        let nextApproverId = '';
        if (newLevel === 1) {
          nextApproverId = 'user-004';
        } else if (newLevel === 2 && reimbursement.overBudget) {
          nextApproverId = 'user-006';
        } else if (newLevel === 2 && !reimbursement.overBudget) {
          nextApproverId = '';
        }

        if (nextApproverId) {
          useNotificationStore.getState().addNotification({
            userId: nextApproverId,
            type: 'warning',
            title: '审批越级通知',
            content: `报销单「${reimbursement.title}」因超时未处理，已越级至您审批`,
            relatedId: reimbursementId,
          });
        }

        const updated = get().updateReimbursement(reimbursementId, updates);
        return { success: true, updatedReimbursement: updated || undefined, message: '已越级审批' };
      },
    }),
    {
      name: 'data-storage',
    }
  )
);

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
  addNotification: (notification: Omit<Notification, 'id' | 'createdAt' | 'isRead'>) => void;
  markAsRead: (id: string) => void;
  markAllAsRead: (userId: string) => void;
  fetchNotifications: (userId: string) => Notification[];
}

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set, get) => ({
      notifications: [],
      unreadCount: 0,
      addNotification: (notification) => {
        const newNotif: Notification = {
          ...notification,
          id: `notif-${Date.now()}`,
          createdAt: new Date().toISOString(),
          isRead: false,
        };
        const currentUser = useAuthStore.getState().currentUser;
        set(state => {
          const updated = [newNotif, ...state.notifications];
          const userNotifs = currentUser ? updated.filter(n => n.userId === currentUser.id) : updated;
          return {
            notifications: updated,
            unreadCount: userNotifs.filter(n => !n.isRead).length,
          };
        });
      },
      markAsRead: (id) => {
        const currentUser = useAuthStore.getState().currentUser;
        set(state => {
          const updated = state.notifications.map(n =>
            n.id === id ? { ...n, isRead: true } : n
          );
          const userNotifs = currentUser ? updated.filter(n => n.userId === currentUser.id) : updated;
          return {
            notifications: updated,
            unreadCount: userNotifs.filter(n => !n.isRead).length,
          };
        });
      },
      markAllAsRead: (userId) => {
        set(state => {
          const updated = state.notifications.map(n =>
            n.userId === userId ? { ...n, isRead: true } : n
          );
          return {
            notifications: updated,
            unreadCount: 0,
          };
        });
      },
      fetchNotifications: (userId) => {
        const currentUser = useAuthStore.getState().currentUser;
        const allNotifs = get().notifications;
        let filtered: Notification[];

        if (currentUser?.role === 'ceo') {
          filtered = allNotifs;
        } else if (currentUser?.role === 'finance') {
          filtered = allNotifs.filter(n =>
            n.userId === userId || n.type === 'payment' || n.type === 'warning'
          );
        } else if (currentUser?.role === 'supervisor') {
          filtered = allNotifs.filter(n =>
            n.userId === userId || n.type === 'approval'
          );
        } else {
          filtered = allNotifs.filter(n => n.userId === userId);
        }

        const unread = filtered.filter(n => !n.isRead).length;
        set({ unreadCount: unread });
        return filtered;
      },
    }),
    {
      name: 'notification-storage',
    }
  )
);

interface BudgetState {
  getDepartmentBudget: (departmentId: string) => Budget | undefined;
  checkBudget: (departmentId: string, amount: number) => { overBudget: boolean; remaining: number; usagePercent: number };
  updateBudgetUsage: (departmentId: string, amount: number, isRevert?: boolean) => void;
  updateBudgetThreshold: (departmentId: string, newThreshold: number) => void;
}

export const useBudgetStore = create<BudgetState>()(
  persist(
    (_set, get) => ({
      getDepartmentBudget: (departmentId) => {
        const budgets = useDataStore.getState().budgets;
        return budgets.find(b => b.departmentId === departmentId && b.year === currentYear && b.month === currentMonth);
      },
      checkBudget: (departmentId, amount) => {
        const budgets = useDataStore.getState().budgets;
        const budget = budgets.find(b => b.departmentId === departmentId && b.year === currentYear && b.month === currentMonth);
        if (!budget) {
          return { overBudget: false, remaining: 0, usagePercent: 0 };
        }
        const remaining = budget.amount - budget.used;
        const overBudget = budget.used + amount > budget.amount;
        const usagePercent = Math.min(100, Math.round(((budget.used + amount) / budget.amount) * 100));
        return { overBudget, remaining, usagePercent };
      },
      updateBudgetUsage: (departmentId, amount, isRevert = false) => {
        useDataStore.setState(state => ({
          budgets: state.budgets.map(b => {
            if (b.departmentId === departmentId && b.year === currentYear && b.month === currentMonth) {
              const newUsed = isRevert
                ? Math.max(0, b.used - amount)
                : Math.min(b.amount, b.used + amount);
              return { ...b, used: newUsed };
            }
            return b;
          }),
        }));
      },
      updateBudgetThreshold: (departmentId, newThreshold) => {
        useDataStore.setState(state => ({
          budgets: state.budgets.map(b => {
            if (b.departmentId === departmentId) {
              return { ...b, threshold: newThreshold };
            }
            return b;
          }),
        }));
      },
    }),
    {
      name: 'budget-storage',
      partialize: () => ({}),
    }
  )
);

useDataStore.getState().initData();
