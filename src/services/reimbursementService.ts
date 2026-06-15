import {
  Reimbursement,
  ReimbursementStatus,
  Invoice,
  UserRole,
  Notification,
  User,
  Department,
} from '@/types';
import { generateId, formatCurrency } from '@/utils/formatters';
import { useDataStore, useNotificationStore, useBudgetStore, useAuthStore } from '@/store';

interface CreateReimbursementData {
  title: string;
  applicantId: string;
  departmentId: string;
  expenseTypeId: string;
  amount: number;
  taxAmount: number;
  totalAmount: number;
  reason: string;
  invoices: Omit<Invoice, 'id' | 'reimbursementId'>[];
}

interface SaveDraftData extends Partial<CreateReimbursementData> {
  id?: string;
  applicantId: string;
  departmentId: string;
}

export function createReimbursement(data: CreateReimbursementData): Reimbursement {
  const now = new Date().toISOString();
  const id = `reimb-${generateId()}`;

  const budgetCheck = useBudgetStore.getState().checkBudget(data.departmentId, data.totalAmount);

  const invoices: Invoice[] = data.invoices.map((inv, idx) => ({
    ...inv,
    id: `inv-${id}-${idx + 1}`,
    reimbursementId: id,
  }));

  const reimbursement: Reimbursement = {
    id,
    title: data.title,
    applicantId: data.applicantId,
    departmentId: data.departmentId,
    expenseTypeId: data.expenseTypeId,
    amount: data.amount,
    taxAmount: data.taxAmount,
    totalAmount: data.totalAmount,
    status: 'draft',
    approvalLevel: 0,
    overBudget: budgetCheck.overBudget,
    reason: data.reason,
    createdAt: now,
    updatedAt: now,
    invoices,
    approvalRecords: [],
  };

  const state = useDataStore.getState();
  useDataStore.setState({
    reimbursements: [...state.reimbursements, reimbursement],
    invoices: [...state.invoices, ...invoices],
  });

  useNotificationStore.getState().addNotification({
    userId: data.applicantId,
    type: 'system',
    title: '报销单已创建',
    content: `您的报销单【${data.title}】已创建成功，当前状态为草稿`,
    relatedId: id,
  });

  return reimbursement;
}

export function submitReimbursement(id: string): { success: boolean; message: string; reimbursement?: Reimbursement } {
  const state = useDataStore.getState();
  const idx = state.reimbursements.findIndex(r => r.id === id);

  if (idx === -1) {
    return { success: false, message: '报销单不存在' };
  }

  const reim = state.reimbursements[idx];
  if (reim.status !== 'draft') {
    return { success: false, message: '只有草稿状态才能提交' };
  }

  const invoicesTotal = reim.invoices.reduce((sum, inv) => sum + inv.amount + inv.taxAmount, 0);
  const tolerance = 0.01;
  const amountMatch = Math.abs(invoicesTotal - reim.totalAmount) <= tolerance * reim.totalAmount + 2;

  if (!amountMatch) {
    return {
      success: false,
      message: `发票金额合计(${formatCurrency(invoicesTotal)})与报销总额(${formatCurrency(reim.totalAmount)})不匹配，请核对`,
    };
  }

  const now = new Date().toISOString();
  const updated: Reimbursement = {
    ...reim,
    status: 'submitted',
    submittedAt: now,
    updatedAt: now,
  };

  const updatedReimbursements = [...state.reimbursements];
  updatedReimbursements[idx] = updated;
  useDataStore.setState({ reimbursements: updatedReimbursements });

  const departments = state.departments;
  const dept = departments.find(d => d.id === reim.departmentId);
  const users = state.users;

  if (dept) {
    const supervisor = users.find(u => u.id === dept.managerId);
    if (supervisor) {
      useNotificationStore.getState().addNotification({
        userId: supervisor.id,
        type: 'approval',
        title: '待审批报销单',
        content: `${users.find(u => u.id === reim.applicantId)?.name || '员工'}提交了【${reim.title}】报销申请，金额${formatCurrency(reim.totalAmount)}，等待您审批`,
        relatedId: id,
      });
    }
  }

  const ceos = users.filter(u => u.role === 'ceo');
  ceos.forEach(ceo => {
    useNotificationStore.getState().addNotification({
      userId: ceo.id,
      type: 'approval',
      title: '新报销单提交',
      content: `【${reim.title}】已提交审批，金额${formatCurrency(reim.totalAmount)}`,
      relatedId: id,
    });
  });

  useNotificationStore.getState().addNotification({
    userId: reim.applicantId,
    type: 'system',
    title: '报销已提交',
    content: `您的报销单【${reim.title}】已提交成功，等待审批`,
    relatedId: id,
  });

  return { success: true, message: '提交成功', reimbursement: updated };
}

export function saveDraft(data: SaveDraftData): Reimbursement {
  const state = useDataStore.getState();
  const now = new Date().toISOString();

  if (data.id) {
    const idx = state.reimbursements.findIndex(r => r.id === data.id);
    if (idx !== -1) {
      const existing = state.reimbursements[idx];
      if (existing.status !== 'draft' && existing.status !== 'rejected') {
        return existing;
      }

      const updated: Reimbursement = {
        ...existing,
        title: data.title ?? existing.title,
        expenseTypeId: data.expenseTypeId ?? existing.expenseTypeId,
        amount: data.amount ?? existing.amount,
        taxAmount: data.taxAmount ?? existing.taxAmount,
        totalAmount: data.totalAmount ?? existing.totalAmount,
        reason: data.reason ?? existing.reason,
        status: 'draft',
        rejectionReason: undefined,
        updatedAt: now,
        invoices: data.invoices
          ? data.invoices.map((inv, i) => ({
              ...inv,
              id: `inv-${data.id}-${i + 1}`,
              reimbursementId: data.id!,
            }))
          : existing.invoices,
      };

      const updatedReimbursements = [...state.reimbursements];
      updatedReimbursements[idx] = updated;

      const oldInvIds = new Set(existing.invoices.map(i => i.id));
      const newInvoices = [
        ...state.invoices.filter(i => !oldInvIds.has(i.id)),
        ...updated.invoices,
      ];

      useDataStore.setState({
        reimbursements: updatedReimbursements,
        invoices: newInvoices,
      });

      return updated;
    }
  }

  const id = `reimb-${generateId()}`;
  const invoices: Invoice[] = (data.invoices || []).map((inv, idx) => ({
    ...inv,
    id: `inv-${id}-${idx + 1}`,
    reimbursementId: id,
  }));

  const reimbursement: Reimbursement = {
    id,
    title: data.title || '未命名报销单',
    applicantId: data.applicantId,
    departmentId: data.departmentId,
    expenseTypeId: data.expenseTypeId || '',
    amount: data.amount || 0,
    taxAmount: data.taxAmount || 0,
    totalAmount: data.totalAmount || 0,
    status: 'draft',
    approvalLevel: 0,
    overBudget: false,
    reason: data.reason || '',
    createdAt: now,
    updatedAt: now,
    invoices,
    approvalRecords: [],
  };

  useDataStore.setState({
    reimbursements: [...state.reimbursements, reimbursement],
    invoices: [...state.invoices, ...invoices],
  });

  return reimbursement;
}

export function getMyReimbursements(userId: string, role: UserRole): Reimbursement[] {
  const state = useDataStore.getState();
  const users = state.users;
  const currentUser = users.find(u => u.id === userId);

  if (!currentUser) return [];

  switch (role) {
    case 'employee':
      return state.reimbursements
        .filter(r => r.applicantId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    case 'supervisor': {
      const deptId = currentUser.departmentId;
      const deptUserIds = new Set(
        users.filter(u => u.departmentId === deptId).map(u => u.id)
      );
      return state.reimbursements
        .filter(r => deptUserIds.has(r.applicantId))
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    }

    case 'finance':
    case 'ceo':
      return [...state.reimbursements].sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );

    default:
      return state.reimbursements
        .filter(r => r.applicantId === userId)
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }
}

export function getReimbursementById(id: string): Reimbursement | undefined {
  return useDataStore.getState().reimbursements.find(r => r.id === id);
}

export function withdrawReimbursement(
  id: string,
  userId: string
): { success: boolean; message: string; reimbursement?: Reimbursement } {
  const state = useDataStore.getState();
  const idx = state.reimbursements.findIndex(r => r.id === id);

  if (idx === -1) {
    return { success: false, message: '报销单不存在' };
  }

  const reim = state.reimbursements[idx];

  if (reim.applicantId !== userId) {
    return { success: false, message: '只有申请人才能撤回' };
  }

  if (reim.status !== 'submitted') {
    return { success: false, message: '只有已提交状态才能撤回' };
  }

  const now = new Date().toISOString();
  const updated: Reimbursement = {
    ...reim,
    status: 'draft',
    approvalLevel: 0,
    updatedAt: now,
  };

  const updatedReimbursements = [...state.reimbursements];
  updatedReimbursements[idx] = updated;
  useDataStore.setState({ reimbursements: updatedReimbursements });

  useNotificationStore.getState().addNotification({
    userId: userId,
    type: 'system',
    title: '报销已撤回',
    content: `您的报销单【${reim.title}】已成功撤回，可修改后重新提交`,
    relatedId: id,
  });

  return { success: true, message: '撤回成功', reimbursement: updated };
}

export function updateReimbursement(
  id: string,
  data: Partial<CreateReimbursementData>
): { success: boolean; message: string; reimbursement?: Reimbursement } {
  const state = useDataStore.getState();
  const idx = state.reimbursements.findIndex(r => r.id === id);

  if (idx === -1) {
    return { success: false, message: '报销单不存在' };
  }

  const reim = state.reimbursements[idx];

  if (reim.status !== 'draft' && reim.status !== 'rejected') {
    return { success: false, message: '只有草稿或驳回状态才能修改' };
  }

  const now = new Date().toISOString();
  let updatedInvoices = reim.invoices;

  if (data.invoices) {
    updatedInvoices = data.invoices.map((inv, i) => ({
      ...inv,
      id: `inv-${id}-${i + 1}`,
      reimbursementId: id,
    }));
  }

  const budgetCheck = useBudgetStore
    .getState()
    .checkBudget(
      data.departmentId || reim.departmentId,
      data.totalAmount || reim.totalAmount
    );

  const updated: Reimbursement = {
    ...reim,
    title: data.title ?? reim.title,
    expenseTypeId: data.expenseTypeId ?? reim.expenseTypeId,
    departmentId: data.departmentId ?? reim.departmentId,
    amount: data.amount ?? reim.amount,
    taxAmount: data.taxAmount ?? reim.taxAmount,
    totalAmount: data.totalAmount ?? reim.totalAmount,
    reason: data.reason ?? reim.reason,
    overBudget: budgetCheck.overBudget,
    status: 'draft',
    updatedAt: now,
    invoices: updatedInvoices,
  };

  const updatedReimbursements = [...state.reimbursements];
  updatedReimbursements[idx] = updated;

  const oldInvIds = new Set(reim.invoices.map(i => i.id));
  const newInvoices = [
    ...state.invoices.filter(i => !oldInvIds.has(i.id) && i.reimbursementId !== id),
    ...updatedInvoices,
  ];

  useDataStore.setState({
    reimbursements: updatedReimbursements,
    invoices: newInvoices,
  });

  return { success: true, message: '更新成功', reimbursement: updated };
}
