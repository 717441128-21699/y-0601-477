import { useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Edit3,
  ArrowLeftCircle,
  CheckCircle2,
  XCircle,
  DollarSign,
  User,
  FileText,
  Calendar,
  Download,
  ShieldCheck,
  Clock,
  AlertTriangle,
  Paperclip,
  Building2,
  Tag,
} from 'lucide-react';
import type { Reimbursement, User as UserType, Department, ExpenseType, ApprovalRecord, Invoice } from '@/types';
import { useAuthStore, useDataStore, useNotificationStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate, formatDateTime, formatHoursAgo } from '@/utils/formatters';
import { STATUS_LABELS, ROLE_LABELS, APPROVAL_TIMEOUT_HOURS } from '@/utils/constants';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import Timeline, { type TimelineItem } from '@/components/common/Timeline';

function getStatusVariant(status: string): 'success' | 'warning' | 'danger' | 'primary' | 'info' | 'gray' {
  const map: Record<string, 'success' | 'warning' | 'danger' | 'primary' | 'info' | 'gray'> = {
    draft: 'gray',
    submitted: 'primary',
    approving: 'warning',
    approved: 'success',
    rejected: 'danger',
    paid: 'success',
  };
  return map[status] || 'gray';
}

export default function ReimbursementDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { reimbursements, users, departments, expenseTypes, processApproval, processPayment, updateReimbursement } = useDataStore();
  const { addNotification } = useNotificationStore();

  const [approvalComment, setApprovalComment] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectInput, setShowRejectInput] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('银行转账');

  const reimb = useMemo<Reimbursement | undefined>(() => {
    if (!id) return reimbursements[0];
    return reimbursements.find((r: Reimbursement) => r.id === id);
  }, [reimbursements, id]);

  const applicant = useMemo<UserType | undefined>(() => {
    if (!reimb) return undefined;
    return users.find((u: UserType) => u.id === reimb.applicantId);
  }, [reimb, users]);

  const dept = useMemo<Department | undefined>(() => {
    if (!reimb) return undefined;
    return departments.find((d: Department) => d.id === reimb.departmentId);
  }, [reimb, departments]);

  const expenseType = useMemo<ExpenseType | undefined>(() => {
    if (!reimb) return undefined;
    return expenseTypes.find((e: ExpenseType) => e.id === reimb.expenseTypeId);
  }, [reimb, expenseTypes]);

  const waitHours = useMemo(() => {
    if (!reimb?.submittedAt) return 0;
    const start = new Date(reimb.submittedAt).getTime();
    return Math.floor((Date.now() - start) / (1000 * 60 * 60));
  }, [reimb]);

  const getApprovalLevel = (r: Reimbursement): 1 | 2 | 3 => {
    if (r.status === 'submitted' || (r.status === 'approving' && r.approvalLevel === 0)) {
      return 1;
    }
    if (r.status === 'approving' && r.approvalLevel >= 1) {
      return r.overBudget ? 2 : 2;
    }
    return 2;
  };

  const isApprover = useMemo(() => {
    if (!currentUser || !reimb) return false;
    if (reimb.status === 'submitted' || (reimb.status === 'approving' && reimb.approvalLevel === 0)) {
      return currentUser.role === 'supervisor' && currentUser.departmentId === reimb.departmentId;
    }
    if (reimb.status === 'approving' && reimb.approvalLevel >= 1) {
      return currentUser.role === 'finance' || currentUser.role === 'ceo';
    }
    if (reimb.status === 'approved') {
      return currentUser.role === 'finance';
    }
    return false;
  }, [currentUser, reimb]);

  const buildTimeline = (): TimelineItem[] => {
    if (!reimb) return [];
    const items: TimelineItem[] = [];

    items.push({
      title: '提交申请',
      time: reimb.submittedAt ? formatDateTime(reimb.submittedAt) : formatDateTime(reimb.createdAt),
      description: `由 ${applicant?.name || '-'} 提交报销单`,
      status: 'done',
    });

    const supRecord = reimb.approvalRecords.find((r: ApprovalRecord) => r.level === 1);
    const supStatus: 'done' | 'active' | 'pending' = supRecord
      ? (supRecord.action === 'reject' ? 'pending' : 'done')
      : (reimb.status === 'submitted' || (reimb.status === 'approving' && reimb.approvalLevel === 0)
          ? 'active'
          : (reimb.status === 'rejected' ? 'pending' : 'pending'));

    const financeRecord = reimb.approvalRecords.find((r: ApprovalRecord) => r.level === 2);
    const financeStatus: 'done' | 'active' | 'pending' = financeRecord
      ? (financeRecord.action === 'reject' ? 'pending' : 'done')
      : (reimb.status === 'approving' && reimb.approvalLevel >= 1
          ? 'active'
          : (reimb.status === 'approved' || reimb.status === 'paid' ? 'done' : 'pending'));

    const supName = supRecord
      ? users.find((u: UserType) => u.id === supRecord.approverId)?.name || '-'
      : (dept ? (users.find((u: UserType) => u.id === dept.managerId)?.name || '部门主管') : '部门主管');
    const financeName = financeRecord
      ? users.find((u: UserType) => u.id === financeRecord.approverId)?.name || '-'
      : '财务人员';

    if (reimb.status !== 'rejected' || (reimb.status === 'rejected' && supRecord)) {
      items.push({
        title: `主管审批${supRecord?.action === 'reject' ? '（驳回）' : ''}`,
        time: supRecord ? formatDateTime(supRecord.createdAt) : '等待审批',
        description: supRecord
          ? `${supName}：${supRecord.comment || (supRecord.action === 'approve' ? '同意' : '驳回')}${supRecord.isAutoEscalated ? '（自动越级）' : ''}`
          : `待 ${supName} 审批`,
        status: reimb.status === 'rejected' && supRecord?.action === 'reject' ? 'pending' : supStatus,
        color: reimb.status === 'rejected' && supRecord?.action === 'reject' ? '#EF4444' : undefined,
      });
    }

    if (reimb.status !== 'rejected' || (reimb.status === 'rejected' && !supRecord)) {
    }

    if (reimb.status !== 'rejected' || financeRecord) {
      items.push({
        title: `财务审批${financeRecord?.action === 'reject' ? '（驳回）' : ''}`,
        time: financeRecord ? formatDateTime(financeRecord.createdAt) : '等待审批',
        description: financeRecord
          ? `${financeName}：${financeRecord.comment || (financeRecord.action === 'approve' ? '同意' : '驳回')}${financeRecord.isAutoEscalated ? '（自动越级）' : ''}`
          : `待 ${financeName} 审批`,
        status: reimb.status === 'rejected' && financeRecord?.action === 'reject' ? 'pending' : financeStatus,
        color: reimb.status === 'rejected' && financeRecord?.action === 'reject' ? '#EF4444' : undefined,
      });
    }

    const approveStatus: 'done' | 'active' | 'pending' =
      reimb.status === 'approved' || reimb.status === 'paid' ? 'done' : 'pending';
    items.push({
      title: '批准完成',
      time: reimb.status === 'approved' || reimb.status === 'paid' ? (reimb.updatedAt ? formatDateTime(reimb.updatedAt) : '已批准') : '等待批准',
      description: reimb.status === 'approved' || reimb.status === 'paid' ? '所有审批流程已完成，等待支付' : '审批通过后进入此阶段',
      status: approveStatus,
    });

    const payStatus: 'done' | 'active' | 'pending' =
      reimb.status === 'paid' ? 'done' : (reimb.status === 'approved' ? 'active' : 'pending');
    items.push({
      title: '支付完成',
      time: reimb.paymentRecord?.paidAt
        ? formatDateTime(reimb.paymentRecord.paidAt)
        : (reimb.status === 'paid' ? '已支付' : '等待支付'),
      description: reimb.paymentRecord
        ? `支付方式：${reimb.paymentRecord.paymentMethod}${reimb.paymentRecord.transactionId ? `，交易号：${reimb.paymentRecord.transactionId}` : ''}${reimb.paymentRecord.remark ? `，备注：${reimb.paymentRecord.remark}` : ''}`
        : '批准完成后由财务安排支付',
      status: payStatus,
    });

    return items;
  };

  const handleBack = () => {
    navigate('/reimbursement/list');
  };

  const handleEdit = () => {
    if (!reimb) return;
    navigate(`/reimbursement/new`);
  };

  const handleWithdraw = () => {
    if (!reimb || !currentUser) return;
    if (confirm(`确定要撤回报销单 ${reimb.id.toUpperCase()} 吗？`)) {
      const result = updateReimbursement(reimb.id, { status: 'draft' });
      if (result) {
        addNotification({
          userId: currentUser.id,
          type: 'system',
          title: '报销已撤回',
          content: `您已撤回报销单「${reimb.title}」`,
          relatedId: reimb.id,
        });
        alert('撤回报销单成功！');
        navigate('/reimbursement/list');
      }
    }
  };

  const handleApprove = () => {
    if (!reimb || !currentUser) return;
    
    const level = getApprovalLevel(reimb);
    const result = processApproval(
      reimb.id,
      currentUser.id,
      'approve',
      level,
      approvalComment || '同意'
    );

    if (result.success) {
      alert('审批通过成功！');
      setApprovalComment('');
    } else {
      alert(result.message);
    }
  };

  const handleReject = () => {
    if (!reimb || !currentUser) return;
    
    if (!showRejectInput) {
      setShowRejectInput(true);
      return;
    }
    if (!rejectReason.trim()) {
      alert('请填写驳回原因');
      return;
    }

    const level = getApprovalLevel(reimb);
    const result = processApproval(
      reimb.id,
      currentUser.id,
      'reject',
      level,
      rejectReason,
      rejectReason
    );

    if (result.success) {
      alert('驳回报销单成功！');
      setRejectReason('');
      setShowRejectInput(false);
    } else {
      alert(result.message);
    }
  };

  const handlePayment = () => {
    if (!reimb || !currentUser) return;
    
    const result = processPayment(
      reimb.id,
      currentUser.id,
      paymentMethod,
      '详情页直接支付'
    );

    if (result.success) {
      alert('支付成功！');
    } else {
      alert(result.message);
    }
  };

  if (!reimb) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-500">
          <FileText className="w-16 h-16 mx-auto mb-4 opacity-40" />
          <p>暂无报销单数据</p>
        </div>
      </div>
    );
  }

  const isTimeout = waitHours >= APPROVAL_TIMEOUT_HOURS;
  const timeRemaining = Math.max(0, APPROVAL_TIMEOUT_HOURS - waitHours);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6">
      <div className="mx-auto max-w-[1600px]">
        <div className="mb-6 flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-4 flex-wrap">
            <button
              onClick={handleBack}
              className="flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 bg-white text-gray-600 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="text-sm font-medium">返回列表</span>
            </button>
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/20">
                <FileText className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-bold text-gray-900 tracking-tight">
                    报销单详情
                  </h1>
                  <span className="font-mono text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-md">
                    {reimb.id.toUpperCase()}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-0.5">
                  创建于 {formatDateTime(reimb.createdAt)}
                  {reimb.updatedAt !== reimb.createdAt && ` · 更新于 ${formatDateTime(reimb.updatedAt)}`}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <Badge
              text={STATUS_LABELS[reimb.status].label}
              variant={getStatusVariant(reimb.status)}
              className="!px-4 !py-1.5 !text-sm"
            />

            {currentUser?.id === reimb.applicantId && (reimb.status === 'draft' || reimb.status === 'rejected') && (
              <Button
                variant="secondary"
                size="md"
                icon={<Edit3 className="w-4 h-4" />}
                onClick={handleEdit}
              >
                继续编辑
              </Button>
            )}
            {currentUser?.id === reimb.applicantId && reimb.status === 'submitted' && (
              <Button
                variant="secondary"
                size="md"
                icon={<ArrowLeftCircle className="w-4 h-4" />}
                onClick={handleWithdraw}
              >
                撤回申请
              </Button>
            )}
            {isApprover && (reimb.status === 'submitted' || reimb.status === 'approving') && (
              <>
                <Button
                  variant="primary"
                  size="md"
                  icon={<CheckCircle2 className="w-4 h-4" />}
                  onClick={handleApprove}
                  className="!bg-gradient-to-r !from-emerald-500 !to-teal-600 hover:!shadow-emerald-500/30"
                >
                  审批通过
                </Button>
                <Button
                  variant="danger"
                  size="md"
                  icon={<XCircle className="w-4 h-4" />}
                  onClick={handleReject}
                >
                  驳回申请
                </Button>
              </>
            )}
            {isApprover && reimb.status === 'approved' && (
              <Button
                variant="primary"
                size="md"
                icon={<DollarSign className="w-4 h-4" />}
                onClick={handlePayment}
              >
                确认支付
              </Button>
            )}
          </div>
        </div>

        {isTimeout && (reimb.status === 'submitted' || reimb.status === 'approving') && (
          <div className="mb-5 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 mt-0.5">
              <AlertTriangle className="h-5 w-5 text-amber-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-amber-800">
                审批超时预警
              </p>
              <p className="text-xs text-amber-700 mt-1">
                已等待 <span className="font-bold">{waitHours}</span> 小时，
                {timeRemaining > 0 ? (
                  <>
                    距离自动越级还有 <span className="font-bold">{timeRemaining}</span> 小时
                  </>
                ) : (
                  <span className="font-semibold text-red-600">即将自动越级处理</span>
                )}
              </p>
            </div>
          </div>
        )}

        {reimb.status === 'rejected' && reimb.rejectionReason && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50/70 p-4 flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-red-100 mt-0.5">
              <XCircle className="h-5 w-5 text-red-600" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-semibold text-red-800">报销单已被驳回</p>
              <p className="text-xs text-red-700 mt-1">
                驳回原因：{reimb.rejectionReason}
              </p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 mb-5">
          <div className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex items-center gap-2">
              <User className="w-4 h-4 text-primary-600" />
              <h3 className="font-semibold text-gray-800">基本信息</h3>
            </div>
            <div className="p-6 space-y-6">
              <div className="flex items-center gap-4 p-4 rounded-2xl bg-gradient-to-br from-primary-50/50 to-slate-50 border border-primary-100/50">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-2xl font-bold shadow-md shadow-primary-500/20">
                    {applicant?.name?.charAt(0) || '?'}
                  </div>
                  <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-white border-2 border-white shadow-sm flex items-center justify-center">
                    <div
                      className={cn(
                        'w-4 h-4 rounded-full',
                        currentUser?.role === 'employee' ? 'bg-blue-400' :
                        currentUser?.role === 'supervisor' ? 'bg-amber-400' :
                        currentUser?.role === 'finance' ? 'bg-emerald-400' : 'bg-purple-400'
                      )}
                    />
                  </div>
                </div>
                <div className="flex-1 min-w-0">
                  <h4 className="text-lg font-bold text-gray-900 truncate">
                    {applicant?.name || '-'}
                  </h4>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <Badge
                      text={ROLE_LABELS[applicant?.role || 'employee']}
                      variant={
                        applicant?.role === 'ceo' ? 'primary' :
                        applicant?.role === 'finance' ? 'success' :
                        applicant?.role === 'supervisor' ? 'warning' : 'info'
                      }
                      className="!px-2.5 !py-0.5 !text-[11px]"
                    />
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <Building2 className="w-3 h-3" />
                      <span>{dept?.name || '-'}</span>
                    </div>
                  </div>
                  <p className="text-xs text-gray-400 mt-1.5">
                    {applicant?.email || '-'}
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3 py-2 border-b border-gray-50">
                  <div className="flex items-center gap-2 min-w-[80px]">
                    <Tag className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="text-xs font-medium text-gray-500">费用类型</span>
                  </div>
                  <div className="text-right">
                    <span className="text-sm font-semibold text-gray-800">{expenseType?.name || '-'}</span>
                    {expenseType?.category && (
                      <p className="text-[11px] text-gray-400 mt-0.5">{expenseType.category}</p>
                    )}
                  </div>
                </div>

                <div className="flex items-start justify-between gap-3 py-2 border-b border-gray-50">
                  <div className="flex items-center gap-2 min-w-[80px]">
                    <Calendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <span className="text-xs font-medium text-gray-500">申请日期</span>
                  </div>
                  <span className="text-sm font-semibold text-gray-800 text-right">
                    {formatDate(reimb.submittedAt || reimb.createdAt)}
                  </span>
                </div>

                {reimb.submittedAt && (
                  <div className="flex items-start justify-between gap-3 py-2 border-b border-gray-50">
                    <div className="flex items-center gap-2 min-w-[80px]">
                      <Clock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="text-xs font-medium text-gray-500">等待时长</span>
                    </div>
                    <span className={cn(
                      'text-sm font-semibold text-right',
                      isTimeout ? 'text-red-600' : 'text-gray-800'
                    )}>
                      {formatHoursAgo(reimb.submittedAt)}
                      {isTimeout && <span className="ml-1 text-[11px] text-red-500">（超时）</span>}
                    </span>
                  </div>
                )}

                <div className="rounded-2xl bg-gradient-to-br from-blue-50/50 to-indigo-50/50 border border-blue-100/50 p-4 mt-4">
                  <p className="text-xs font-medium text-gray-600 mb-1">报销事由</p>
                  <p className="text-sm text-gray-800 leading-relaxed">
                    {reimb.reason || '-'}
                  </p>
                  {reimb.overBudget && (
                    <div className="mt-3 flex items-center gap-1.5 text-xs text-amber-700 bg-amber-50 px-2.5 py-1.5 rounded-lg inline-flex">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      <span>超出部门月度预算</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border-2 border-primary-100 bg-gradient-to-br from-primary-50/30 to-white p-5">
                <p className="text-xs font-medium text-gray-500 mb-3">金额明细</p>
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">税前金额</span>
                    <span className="text-sm font-medium text-gray-800 font-number">
                      {formatCurrency(reimb.amount)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-gray-600">税额</span>
                    <span className="text-sm font-medium text-gray-800 font-number">
                      {formatCurrency(reimb.taxAmount)}
                    </span>
                  </div>
                  <div className="h-px bg-primary-100 my-2" />
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-gray-800">价税合计</span>
                    <span className="text-xl font-bold text-primary-700 font-number">
                      {formatCurrency(reimb.totalAmount)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary-600" />
              <h3 className="font-semibold text-gray-800">审批流程</h3>
            </div>
            <div className="p-6">
              <Timeline items={buildTimeline()} />
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gradient-to-r from-gray-50 to-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-primary-600" />
                <h3 className="font-semibold text-gray-800">发票与附件</h3>
              </div>
              <span className="text-xs text-gray-400">
                {reimb.invoices.length} 张发票
              </span>
            </div>
            <div className="p-6 space-y-3">
              {reimb.invoices.length === 0 ? (
                <div className="py-8 text-center text-gray-400">
                  <Paperclip className="w-10 h-10 mx-auto mb-2 opacity-30" />
                  <p className="text-sm">暂无发票信息</p>
                </div>
              ) : (
                reimb.invoices.map((inv: Invoice, idx: number) => (
                  <div
                    key={inv.id}
                    className={cn(
                      'rounded-2xl border p-4 transition-all hover:shadow-md',
                      inv.verifyStatus === 'verified'
                        ? 'border-emerald-200 bg-gradient-to-br from-emerald-50/40 to-white'
                        : inv.verifyStatus === 'failed'
                        ? 'border-red-200 bg-gradient-to-br from-red-50/40 to-white'
                        : 'border-gray-200 bg-gradient-to-br from-amber-50/30 to-white'
                    )}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono font-semibold text-gray-700 truncate">
                            {inv.invoiceNumber}
                          </span>
                          <Badge
                            text={inv.verifyStatus === 'verified' ? '已核验' : inv.verifyStatus === 'failed' ? '核验失败' : '待核验'}
                            variant={inv.verifyStatus === 'verified' ? 'success' : inv.verifyStatus === 'failed' ? 'danger' : 'warning'}
                            className="!px-2 !py-0.5 !text-[10px]"
                          />
                        </div>
                        <p className="text-xs text-gray-500 truncate" title={inv.vendor}>
                          {inv.vendor}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <span className="text-gray-400">金额：</span>
                        <span className="font-semibold text-gray-700 font-number">
                          {formatCurrency(inv.amount)}
                        </span>
                      </div>
                      <div>
                        <span className="text-gray-400">税率：</span>
                        <span className="font-semibold text-gray-700">
                          {(inv.taxRate * 100).toFixed(0)}%
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-gray-400">开票日期：</span>
                        <span className="font-medium text-gray-700">{formatDate(inv.invoiceDate)}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}

              <div className="pt-3 mt-2 border-t border-gray-100">
                <p className="text-xs font-medium text-gray-600 mb-3 flex items-center gap-1.5">
                  <Paperclip className="w-3.5 h-3.5" />
                  其他附件
                </p>
                <div className="space-y-2">
                  {[
                    { name: '出差行程单.pdf', size: '245 KB' },
                    { name: '住宿明细.xlsx', size: '18 KB' },
                  ].map((f, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-100 bg-gray-50/50 hover:border-primary-200 hover:bg-primary-50/30 transition-all group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                          <FileText className="w-4 h-4 text-blue-600" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-gray-700 truncate">{f.name}</p>
                          <p className="text-[11px] text-gray-400">{f.size}</p>
                        </div>
                      </div>
                      <button className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium text-primary-600 hover:bg-primary-100 transition-colors shrink-0">
                        <Download className="w-3.5 h-3.5" />
                        下载
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>

        {isApprover && (reimb.status === 'submitted' || reimb.status === 'approving') && (
          <div className="rounded-3xl border-2 border-primary-200 bg-gradient-to-br from-primary-50/50 via-white to-blue-50/30 shadow-md overflow-hidden">
            <div className="px-6 py-4 border-b border-primary-100/50 flex items-center gap-2 bg-white/60">
              <ShieldCheck className="w-4 h-4 text-primary-600" />
              <h3 className="font-semibold text-gray-800">审批操作区</h3>
              <span className="ml-auto text-xs text-primary-600 bg-primary-100 px-2.5 py-1 rounded-full font-medium">
                当前审批人：{currentUser?.name}
              </span>
            </div>
            <div className="p-6 space-y-5">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  审批意见
                  <span className="ml-1 text-xs font-normal text-gray-400">（选填）</span>
                </label>
                <textarea
                  value={approvalComment}
                  onChange={(e) => setApprovalComment(e.target.value)}
                  placeholder="请输入审批意见，如：同意报销、情况属实等..."
                  rows={3}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all resize-none bg-white/80"
                />
              </div>

              {showRejectInput && (
                <div className="rounded-2xl border-2 border-red-200 bg-red-50/50 p-5 animate-slide-up">
                  <label className="block text-sm font-medium text-red-800 mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4" />
                    驳回原因
                    <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    placeholder="请详细说明驳回原因，便于申请人了解并修改..."
                    rows={3}
                    className="w-full rounded-xl border border-red-200 bg-white px-4 py-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10 transition-all resize-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between flex-wrap gap-4 pt-2">
                <p className="text-xs text-gray-400 max-w-md">
                  {isTimeout && (
                    <span className="text-amber-600 font-medium">
                      ⚠️ 该申请已等待超过 {APPROVAL_TIMEOUT_HOURS} 小时，请尽快处理
                    </span>
                  )}
                </p>
                <div className="flex items-center gap-3">
                  <Button
                    variant={showRejectInput ? 'danger' : 'secondary'}
                    size="lg"
                    icon={<XCircle className="w-4 h-4" />}
                    onClick={handleReject}
                  >
                    {showRejectInput ? '确认驳回' : '驳回申请'}
                  </Button>
                  <Button
                    variant="primary"
                    size="lg"
                    icon={<CheckCircle2 className="w-4 h-4" />}
                    onClick={handleApprove}
                    className="!bg-gradient-to-r !from-emerald-500 !via-emerald-600 !to-teal-600 hover:!shadow-emerald-500/30"
                  >
                    审批通过
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
