import { useState, useMemo, useRef, useCallback } from 'react';
import {
  FileText,
  Upload,
  CheckCircle2,
  XCircle,
  Shield,
  AlertTriangle,
  ChevronDown,
  Save,
  Send,
  ClipboardCheck,
  ArrowRight,
  X,
  UserCheck,
  Calculator,
  Trash2,
} from 'lucide-react';
import type { ExpenseType, VerifyResult, Invoice, ReimbursementStatus } from '@/types';
import { useDataStore, useAuthStore, useBudgetStore, useNotificationStore } from '@/store';
import { verifyInvoiceFull, type FullVerifyResult } from '@/services/invoiceService';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { useNavigate } from 'react-router-dom';

type StepKey = 'info' | 'invoice' | 'confirm';

const STEPS: { key: StepKey; label: string }[] = [
  { key: 'info', label: '填写信息' },
  { key: 'invoice', label: '上传发票' },
  { key: 'confirm', label: '确认提交' },
];

interface InvoiceForm {
  invoiceNumber: string;
  invoiceCode: string;
  vendor: string;
  invoiceDate: string;
  invoiceAmount: string;
  taxRate: string;
}

interface AttachFile {
  id: string;
  name: string;
  size: number;
}

type VerifyStatus = 'idle' | 'verifying' | 'done';

export default function NewReimbursementPage() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState<StepKey>('info');
  const { currentUser } = useAuthStore();
  const { expenseTypes, departments, invoices, addReimbursement } = useDataStore();
  const { checkBudget, getDepartmentBudget, updateBudgetUsage } = useBudgetStore();
  const { addNotification } = useNotificationStore();

  const [title, setTitle] = useState('');
  const [expenseTypeId, setExpenseTypeId] = useState('');
  const [expenseDate, setExpenseDate] = useState(formatDate(new Date()));
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [attachFiles, setAttachFiles] = useState<AttachFile[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [invoiceForm, setInvoiceForm] = useState<InvoiceForm>({
    invoiceNumber: '',
    invoiceCode: '',
    vendor: '',
    invoiceDate: formatDate(new Date()),
    invoiceAmount: '',
    taxRate: '',
  });
  const [verifyStatus, setVerifyStatus] = useState<VerifyStatus>('idle');
  const [verifyResult, setVerifyResult] = useState<FullVerifyResult | null>(null);
  const [verifyFlags, setVerifyFlags] = useState<{
    authenticity: boolean | null;
    duplicate: boolean | null;
    taxRateMatch: boolean | null;
  }>({
    authenticity: null,
    duplicate: null,
    taxRateMatch: null,
  });
  const [savedInvoice, setSavedInvoice] = useState<Invoice | null>(null);

  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedExpenseType = useMemo<ExpenseType | undefined>(() => {
    return expenseTypes.find((e) => e.id === expenseTypeId);
  }, [expenseTypes, expenseTypeId]);

  const department = useMemo(() => {
    if (!currentUser) return undefined;
    return departments.find((d) => d.id === currentUser.departmentId);
  }, [currentUser, departments]);

  const numericAmount = parseFloat(amount) || 0;
  const taxRate = selectedExpenseType ? selectedExpenseType.defaultTaxRate : 0;
  const taxAmount = numericAmount * taxRate;
  const totalAmount = numericAmount + taxAmount;

  const budgetCheck = useMemo(() => {
    if (!currentUser) return null;
    return checkBudget(currentUser.departmentId, totalAmount);
  }, [currentUser, totalAmount, checkBudget]);

  const currentBudget = useMemo(() => {
    if (!currentUser) return null;
    return getDepartmentBudget(currentUser.departmentId);
  }, [currentUser, getDepartmentBudget]);

  const needTwoLevel = budgetCheck ? budgetCheck.overBudget : false;

  const allRequiredFilled = useMemo(() => {
    return (
      title.trim() !== '' &&
      expenseTypeId !== '' &&
      expenseDate !== '' &&
      numericAmount > 0 &&
      reason.trim() !== ''
    );
  }, [title, expenseTypeId, expenseDate, numericAmount, reason]);

  const invoiceVerified = verifyFlags.authenticity && verifyFlags.duplicate && verifyFlags.taxRateMatch;

  const canSubmit = allRequiredFilled && invoiceVerified === true && !isSubmitting;

  const handleVerify = useCallback(async () => {
    if (!expenseTypeId) {
      alert('请先选择费用类型');
      return;
    }

    setVerifyStatus('verifying');
    setVerifyFlags({ authenticity: null, duplicate: null, taxRateMatch: null });
    setVerifyResult(null);
    setSavedInvoice(null);

    const invAmount = parseFloat(invoiceForm.invoiceAmount) || 0;
    const invRate = invoiceForm.taxRate ? parseFloat(invoiceForm.taxRate) / 100 : taxRate;
    const invTaxAmount = invAmount * invRate;

    await new Promise((resolve) => setTimeout(resolve, 400));

    const result = verifyInvoiceFull(
      {
        invoiceNumber: invoiceForm.invoiceNumber,
        invoiceCode: invoiceForm.invoiceCode,
        amount: invAmount,
        taxRate: invRate,
        taxAmount: invTaxAmount,
        vendor: invoiceForm.vendor,
        invoiceDate: invoiceForm.invoiceDate,
      },
      expenseTypeId,
      invoices
    );

    setVerifyFlags((prev) => ({ ...prev, authenticity: result.isVerified }));

    await new Promise((resolve) => setTimeout(resolve, 300));
    setVerifyFlags((prev) => ({ ...prev, duplicate: !result.isDuplicate }));

    await new Promise((resolve) => setTimeout(resolve, 300));
    const taxMatchResult = result.errors.every(e => !e.includes('税率')) && 
                          result.warnings.every(w => !w.includes('税率'));
    setVerifyFlags((prev) => ({ ...prev, taxRateMatch: taxMatchResult }));

    const amountDiff = Math.abs(invAmount - numericAmount);
    if (invoiceForm.invoiceAmount && amountDiff > numericAmount * 0.1 && numericAmount > 0) {
      result.warnings.push('发票金额与报销金额差异较大，请核实');
    }

    setVerifyResult(result);

    if (result.passed) {
      const newInvoice: Invoice = {
        id: '',
        reimbursementId: '',
        invoiceNumber: invoiceForm.invoiceNumber.trim(),
        invoiceCode: invoiceForm.invoiceCode?.trim() || '',
        amount: invAmount,
        taxRate: invRate,
        taxAmount: invTaxAmount,
        vendor: invoiceForm.vendor.trim(),
        invoiceDate: invoiceForm.invoiceDate,
        isVerified: result.isVerified,
        isDuplicate: result.isDuplicate,
        verifyStatus: result.verifyStatus,
      };
      setSavedInvoice(newInvoice);
    }

    setVerifyStatus('done');
  }, [invoiceForm, numericAmount, taxRate, expenseTypeId, invoices]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newFiles: AttachFile[] = Array.from(files).map((f, idx) => ({
      id: `file-${Date.now()}-${idx}`,
      name: f.name,
      size: f.size,
    }));
    setAttachFiles((prev) => [...prev, ...newFiles]);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleRemoveFile = (id: string) => {
    setAttachFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;
    const newFiles: AttachFile[] = Array.from(files).map((f, idx) => ({
      id: `file-${Date.now()}-${idx}`,
      name: f.name,
      size: f.size,
    }));
    setAttachFiles((prev) => [...prev, ...newFiles]);
  };

  const createReimbursementData = useCallback((status: ReimbursementStatus) => {
    if (!currentUser || !savedInvoice) return null;

    const invoicesData = savedInvoice ? [savedInvoice] : [];
    const submittedAt = status !== 'draft' ? new Date().toISOString() : undefined;

    return {
      title,
      applicantId: currentUser.id,
      departmentId: currentUser.departmentId,
      expenseTypeId,
      amount: numericAmount,
      taxAmount,
      totalAmount,
      status,
      approvalLevel: status === 'submitted' ? 0 : (0 as 0 | 1 | 2),
      overBudget: budgetCheck?.overBudget || false,
      reason,
      rejectionReason: undefined,
      submittedAt,
      invoices: invoicesData,
      approvalRecords: [],
      paymentRecord: undefined,
    };
  }, [currentUser, savedInvoice, title, expenseTypeId, numericAmount, taxAmount, totalAmount, reason, budgetCheck]);

  const handleSaveDraft = useCallback(() => {
    if (!currentUser) return;
    if (!allRequiredFilled) {
      alert('请填写所有必填项后再暂存');
      return;
    }

    const draftInvoice: Invoice = savedInvoice || {
      id: '',
      reimbursementId: '',
      invoiceNumber: invoiceForm.invoiceNumber.trim(),
      invoiceCode: invoiceForm.invoiceCode?.trim() || '',
      amount: parseFloat(invoiceForm.invoiceAmount) || 0,
      taxRate: invoiceForm.taxRate ? parseFloat(invoiceForm.taxRate) / 100 : taxRate,
      taxAmount: (parseFloat(invoiceForm.invoiceAmount) || 0) * (invoiceForm.taxRate ? parseFloat(invoiceForm.taxRate) / 100 : taxRate),
      vendor: invoiceForm.vendor.trim(),
      invoiceDate: invoiceForm.invoiceDate,
      isVerified: verifyFlags.authenticity === true,
      isDuplicate: verifyFlags.duplicate === false,
      verifyStatus: verifyResult?.verifyStatus || 'pending',
    };

    const draftData = {
      title,
      applicantId: currentUser.id,
      departmentId: currentUser.departmentId,
      expenseTypeId,
      amount: numericAmount,
      taxAmount,
      totalAmount,
      status: 'draft' as const,
      approvalLevel: 0 as 0 | 1 | 2,
      overBudget: budgetCheck?.overBudget || false,
      reason,
      invoices: [draftInvoice],
      approvalRecords: [],
    };

    const newReimbursement = addReimbursement(draftData);

    addNotification({
      userId: currentUser.id,
      type: 'system',
      title: '草稿已保存',
      content: `您的报销单「${title}」已保存为草稿`,
      relatedId: newReimbursement.id,
    });

    alert('已暂存为草稿，您可以在报销单列表中继续编辑');
    navigate('/reimbursement/list');
  }, [currentUser, allRequiredFilled, savedInvoice, invoiceForm, title, expenseTypeId, numericAmount, taxAmount, totalAmount, reason, budgetCheck, taxRate, verifyFlags, verifyResult, addReimbursement, addNotification, navigate]);

  const handleSubmit = useCallback(() => {
    if (!canSubmit || !currentUser || !savedInvoice) return;
    
    setIsSubmitting(true);
    
    setTimeout(() => {
      const reimbursementData = createReimbursementData('submitted');
      if (!reimbursementData) {
        setIsSubmitting(false);
        return;
      }

      const newReimbursement = addReimbursement(reimbursementData);

      const dept = departments.find(d => d.id === currentUser.departmentId);
      if (dept) {
        addNotification({
          userId: dept.managerId,
          type: 'approval',
          title: '待审批报销单',
          content: `${currentUser.name}提交了报销单「${title}」，等待您审批`,
          relatedId: newReimbursement.id,
        });
      }

      addNotification({
        userId: currentUser.id,
        type: 'system',
        title: '报销申请已提交',
        content: `您的报销单「${title}」已提交成功，等待审批`,
        relatedId: newReimbursement.id,
      });

      setIsSubmitting(false);
      alert('报销单已成功提交审批！');
      navigate('/reimbursement/list');
    }, 1200);
  }, [canSubmit, currentUser, savedInvoice, createReimbursementData, addReimbursement, departments, title, addNotification, navigate]);

  const stepIdx = STEPS.findIndex((s) => s.key === currentStep);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6">
      <style>{`
        @keyframes spin-slow { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      `}</style>

      <div className="mx-auto max-w-[1400px]">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/20">
                <FileText className="h-5 w-5 text-white" strokeWidth={2} />
              </div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                新建报销单
              </h1>
            </div>
            <p className="text-sm text-gray-500">
              请按步骤填写报销信息并上传发票，提交后将进入审批流程
            </p>
          </div>
        </header>

        <div className="mb-8 rounded-3xl bg-white border border-gray-100 p-5 shadow-sm">
          <div className="relative flex items-center justify-between max-w-2xl mx-auto">
            <div className="absolute left-6 right-6 top-6 h-0.5 bg-gray-100" />
            <div
              className="absolute left-6 top-6 h-0.5 bg-gradient-to-r from-blue-500 to-blue-400 transition-all duration-500"
              style={{ width: `${(stepIdx / (STEPS.length - 1)) * (100 - 12)}%` }}
            />
            {STEPS.map((step, idx) => {
              const isActive = idx === stepIdx;
              const isDone = idx < stepIdx;
              return (
                <div key={step.key} className="relative z-10 flex flex-col items-center">
                  <button
                    onClick={() => setCurrentStep(step.key)}
                    className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-full border-2 font-semibold transition-all duration-300',
                      isActive
                        ? 'border-blue-500 bg-blue-500 text-white shadow-lg shadow-blue-500/30 scale-110'
                        : isDone
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-gray-200 bg-white text-gray-400'
                    )}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-5 w-5" />
                    ) : (
                      <span>{idx + 1}</span>
                    )}
                  </button>
                  <span
                    className={cn(
                      'mt-3 text-sm font-medium transition-colors',
                      isActive
                        ? 'text-blue-600'
                        : isDone
                        ? 'text-gray-700'
                        : 'text-gray-400'
                    )}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3 space-y-5">
            <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
              <h2 className="mb-5 text-lg font-semibold text-gray-900 flex items-center gap-2">
                <ClipboardCheck className="h-5 w-5 text-blue-500" />
                报销信息
              </h2>

              <div className="space-y-5">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    报销标题
                    <span className="ml-1 text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="如：北京出差差旅费、客户招待费等"
                    className={cn(
                      'w-full rounded-xl border px-4 py-3 text-sm outline-none transition-all',
                      'placeholder:text-gray-400',
                      title.trim()
                        ? 'border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10'
                        : 'border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10'
                    )}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      费用类型
                      <span className="ml-1 text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <select
                        value={expenseTypeId}
                        onChange={(e) => setExpenseTypeId(e.target.value)}
                        className="w-full appearance-none rounded-xl border border-gray-200 bg-white px-4 py-3 pr-10 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all cursor-pointer"
                      >
                        <option value="">请选择费用类型</option>
                        {expenseTypes.map((et) => (
                          <option key={et.id} value={et.id}>
                            {et.name}（{et.category} · 税率{(et.defaultTaxRate * 100).toFixed(0)}%）
                          </option>
                        ))}
                      </select>
                      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                    </div>
                    {selectedExpenseType && (
                      <p className="mt-1.5 text-xs text-gray-500">
                        类别：{selectedExpenseType.category} · 默认税率：
                        {(selectedExpenseType.defaultTaxRate * 100).toFixed(0)}%
                        {selectedExpenseType.requiresInvoice && (
                          <span className="ml-1 text-amber-600">（需提供发票）</span>
                        )}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      费用日期
                      <span className="ml-1 text-red-500">*</span>
                    </label>
                    <input
                      type="date"
                      value={expenseDate}
                      onChange={(e) => setExpenseDate(e.target.value)}
                      className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      报销金额（税前）
                      <span className="ml-1 text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400">
                        ¥
                      </span>
                      <input
                        type="number"
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder="0.00"
                        step="0.01"
                        min="0"
                        className="w-full rounded-xl border border-gray-200 pl-8 pr-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      税额
                      <span className="text-gray-400 font-normal ml-1">（自动）</span>
                    </label>
                    <div className="w-full rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-600 flex items-center">
                      <span className="text-gray-400 mr-1">¥</span>
                      {taxAmount.toFixed(2)}
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      价税合计
                    </label>
                    <div className="w-full rounded-xl border-2 border-blue-100 bg-blue-50/50 px-4 py-3 text-sm font-semibold text-blue-700 flex items-center">
                      <span className="mr-1">¥</span>
                      {totalAmount.toFixed(2)}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    报销事由
                    <span className="ml-1 text-red-500">*</span>
                  </label>
                  <textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="请详细描述报销事由，如：出差目的地、参与人员、客户名称等..."
                    rows={4}
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10 transition-all resize-none placeholder:text-gray-400"
                  />
                  <div className="mt-1 flex justify-end">
                    <span className="text-xs text-gray-400">{reason.length} 字</span>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    附件上传
                    <span className="ml-2 text-xs text-gray-400 font-normal">
                      支持 PDF、图片、Excel 等格式
                    </span>
                  </label>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="cursor-pointer rounded-2xl border-2 border-dashed border-gray-200 bg-gray-50/50 p-6 text-center hover:border-blue-300 hover:bg-blue-50/30 transition-all"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <div className="flex flex-col items-center gap-2">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white shadow-sm">
                        <Upload className="h-5 w-5 text-gray-400" />
                      </div>
                      <span className="text-sm font-medium text-gray-700">
                        点击或拖拽文件到此处上传
                      </span>
                      <span className="text-xs text-gray-400">
                        单次最多上传 10 个文件
                      </span>
                    </div>
                  </div>

                  {attachFiles.length > 0 && (
                    <div className="mt-3 space-y-2">
                      {attachFiles.map((f) => (
                        <div
                          key={f.id}
                          className="flex items-center justify-between rounded-xl border border-gray-100 bg-gray-50 px-4 py-2.5"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-100 text-blue-600">
                              <FileText className="h-4 w-4" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm font-medium text-gray-800 truncate">
                                {f.name}
                              </p>
                              <p className="text-xs text-gray-400">
                                {(f.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleRemoveFile(f.id);
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-5">
            <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                  <Shield className="h-5 w-5 text-emerald-500" />
                  发票核验
                </h2>
                <span
                  className={cn(
                    'inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-medium',
                    verifyStatus === 'done'
                      ? verifyResult?.passed
                        ? 'bg-emerald-50 text-emerald-600'
                        : 'bg-amber-50 text-amber-600'
                      : verifyStatus === 'verifying'
                      ? 'bg-blue-50 text-blue-600'
                      : 'bg-gray-50 text-gray-500'
                  )}
                >
                  {verifyStatus === 'verifying'
                    ? '核验中...'
                    : verifyStatus === 'done'
                    ? verifyResult?.passed
                      ? '核验通过'
                      : '需关注'
                    : '待核验'}
                </span>
              </div>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      发票号码
                    </label>
                    <input
                      type="text"
                      value={invoiceForm.invoiceNumber}
                      onChange={(e) =>
                        setInvoiceForm((prev) => ({
                          ...prev,
                          invoiceNumber: e.target.value,
                        }))
                      }
                      placeholder="请输入发票号"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      发票代码
                    </label>
                    <input
                      type="text"
                      value={invoiceForm.invoiceCode}
                      onChange={(e) =>
                        setInvoiceForm((prev) => ({
                          ...prev,
                          invoiceCode: e.target.value,
                        }))
                      }
                      placeholder="请输入发票代码"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1.5">
                    开票方
                  </label>
                  <input
                    type="text"
                    value={invoiceForm.vendor}
                    onChange={(e) =>
                      setInvoiceForm((prev) => ({ ...prev, vendor: e.target.value }))
                    }
                    placeholder="请输入开票方名称"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      开票日期
                    </label>
                    <input
                      type="date"
                      value={invoiceForm.invoiceDate}
                      onChange={(e) =>
                        setInvoiceForm((prev) => ({
                          ...prev,
                          invoiceDate: e.target.value,
                        }))
                      }
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      发票金额
                    </label>
                    <input
                      type="number"
                      value={invoiceForm.invoiceAmount}
                      onChange={(e) =>
                        setInvoiceForm((prev) => ({
                          ...prev,
                          invoiceAmount: e.target.value,
                        }))
                      }
                      placeholder="0.00"
                      step="0.01"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1.5">
                      税率（%）
                    </label>
                    <input
                      type="number"
                      value={invoiceForm.taxRate}
                      onChange={(e) =>
                        setInvoiceForm((prev) => ({ ...prev, taxRate: e.target.value }))
                      }
                      placeholder={selectedExpenseType ? `${selectedExpenseType.defaultTaxRate * 100}` : '如 6'}
                      step="0.01"
                      className="w-full rounded-lg border border-gray-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/10"
                    />
                  </div>
                </div>

                <button
                  onClick={handleVerify}
                  disabled={
                    verifyStatus === 'verifying' ||
                    !invoiceForm.invoiceNumber ||
                    !invoiceForm.vendor
                  }
                  className={cn(
                    'w-full rounded-xl py-3 text-sm font-semibold transition-all flex items-center justify-center gap-2',
                    verifyStatus === 'verifying'
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : !invoiceForm.invoiceNumber || !invoiceForm.vendor
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/20 hover:shadow-lg hover:shadow-emerald-500/30 hover:-translate-y-0.5'
                  )}
                >
                  {verifyStatus === 'verifying' ? (
                    <>
                      <Shield
                        className="h-4 w-4"
                        style={{ animation: 'spin-slow 1.2s linear infinite' }}
                      />
                      正在核验发票信息...
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4" />
                      立即核验
                    </>
                  )}
                </button>
              </div>

              <div className="mt-5 grid grid-cols-3 gap-2">
                {[
                  { key: 'authenticity' as const, label: '发票真伪' },
                  { key: 'duplicate' as const, label: '发票查重' },
                  { key: 'taxRateMatch' as const, label: '税率匹配' },
                ].map((item) => (
                  <div
                    key={item.key}
                    className={cn(
                      'flex flex-col items-center justify-center rounded-xl px-2 py-3 text-center border transition-all',
                      verifyFlags[item.key] === true
                        ? 'border-emerald-200 bg-emerald-50'
                        : verifyFlags[item.key] === false
                        ? 'border-red-200 bg-red-50'
                        : verifyStatus === 'verifying'
                        ? 'border-blue-200 bg-blue-50'
                        : 'border-gray-100 bg-gray-50'
                    )}
                  >
                    <div className="mb-1.5">
                      {verifyFlags[item.key] === true ? (
                        <CheckCircle2 className="h-6 w-6 text-emerald-500" />
                      ) : verifyFlags[item.key] === false ? (
                        <XCircle className="h-6 w-6 text-red-500" />
                      ) : (
                        <div
                          className={cn(
                            'h-6 w-6 rounded-full border-2',
                            verifyStatus === 'verifying'
                              ? 'border-blue-300 border-t-blue-500 animate-spin'
                              : 'border-gray-200'
                          )}
                        />
                      )}
                    </div>
                    <span
                      className={cn(
                        'text-xs font-medium',
                        verifyFlags[item.key] === true
                          ? 'text-emerald-600'
                          : verifyFlags[item.key] === false
                          ? 'text-red-600'
                          : 'text-gray-500'
                      )}
                    >
                      {item.label}
                    </span>
                  </div>
                ))}
              </div>

              {verifyResult && (
                <div className="mt-4 space-y-2">
                  {verifyResult.errors.length > 0 && (
                    <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                      {verifyResult.errors.map((err, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 text-xs text-red-700 first:pt-0 py-0.5"
                        >
                          <XCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{err}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {verifyResult.warnings.length > 0 && (
                    <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                      {verifyResult.warnings.map((warn, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2 text-xs text-amber-700 first:pt-0 py-0.5"
                        >
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>{warn}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  {verifyResult.passed &&
                    verifyResult.errors.length === 0 &&
                    verifyResult.warnings.length === 0 && (
                      <div className="rounded-xl border border-emerald-100 bg-emerald-50 p-3">
                        <div className="flex items-start gap-2 text-xs text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                          <span>发票信息核验通过，一切正常</span>
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>

            <div
              className={cn(
                'rounded-3xl border p-6 shadow-sm transition-all',
                budgetCheck?.overBudget
                  ? 'bg-white border-red-200'
                  : 'bg-white border-gray-100'
              )}
            >
              <h2 className="mb-5 text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Calculator className="h-5 w-5 text-violet-500" />
                预算校验
              </h2>

              <div className="space-y-3.5">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">所属部门</span>
                  <span className="text-sm font-semibold text-gray-800">
                    {department?.name || '-'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">月度预算</span>
                  <span className="text-sm font-semibold text-gray-800">
                    {formatCurrency(currentBudget?.amount || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">已使用</span>
                  <span className="text-sm font-semibold text-gray-800">
                    {formatCurrency(currentBudget?.used || 0)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">本次金额</span>
                  <span className="text-sm font-semibold text-blue-600">
                    {formatCurrency(totalAmount)}
                  </span>
                </div>
                <div className="h-px bg-gray-100" />
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">预计剩余</span>
                  <span
                    className={cn(
                      'text-sm font-semibold',
                      budgetCheck && budgetCheck.remaining < 0
                        ? 'text-red-600'
                        : 'text-emerald-600'
                    )}
                  >
                    {budgetCheck
                      ? formatCurrency(Math.max(0, budgetCheck.remaining))
                      : '-'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-500">预计使用率</span>
                  <span
                    className={cn(
                      'text-sm font-bold',
                      budgetCheck && budgetCheck.usagePercent >= 100
                        ? 'text-red-600'
                        : budgetCheck && budgetCheck.usagePercent >= 80
                        ? 'text-amber-600'
                        : 'text-emerald-600'
                    )}
                  >
                    {budgetCheck ? `${budgetCheck.usagePercent}%` : '-'}
                  </span>
                </div>

                <div className="mt-2">
                  <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-500',
                        budgetCheck?.usagePercent && budgetCheck.usagePercent >= 100
                          ? 'bg-gradient-to-r from-red-400 to-red-500'
                          : budgetCheck?.usagePercent && budgetCheck.usagePercent >= 80
                          ? 'bg-gradient-to-r from-amber-400 to-amber-500'
                          : 'bg-gradient-to-r from-emerald-400 to-emerald-500'
                      )}
                      style={{
                        width: `${Math.min(100, budgetCheck?.usagePercent || 0)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {needTwoLevel && (
                <div className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4">
                  <div className="flex items-start gap-2.5">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-100 mt-0.5">
                      <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-red-700">
                        预计将超出部门月度预算
                      </p>
                      <p className="mt-1 text-xs text-red-600/80">
                        根据公司制度，超支报销单将触发两级审批流程
                      </p>
                    </div>
                  </div>
                </div>
              )}

              <div className="mt-5 rounded-xl bg-gradient-to-br from-slate-50 to-blue-50/50 p-4 border border-gray-100">
                <p className="text-xs font-medium text-gray-600 mb-3">
                  审批流程预览
                </p>
                <div className="flex items-center justify-center gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-xl shadow-sm',
                        needTwoLevel
                          ? 'bg-gradient-to-br from-amber-400 to-amber-500 text-white'
                          : 'bg-gradient-to-br from-emerald-400 to-emerald-500 text-white'
                      )}
                    >
                      <UserCheck className="h-4 w-4" />
                    </div>
                    <div className="text-xs">
                      <p className="font-semibold text-gray-800">主管审批</p>
                      <p className="text-gray-400">一级审批</p>
                    </div>
                  </div>

                  <ArrowRight className="h-4 w-4 text-gray-300 mx-1" />

                  <div className="flex items-center gap-2">
                    <div
                      className={cn(
                        'flex h-9 w-9 items-center justify-center rounded-xl shadow-sm',
                        needTwoLevel
                          ? 'bg-gradient-to-br from-red-400 to-red-500 text-white'
                          : 'bg-gray-100 text-gray-400'
                      )}
                    >
                      <Calculator className="h-4 w-4" />
                    </div>
                    <div className="text-xs">
                      <p
                        className={cn(
                          'font-semibold',
                          needTwoLevel ? 'text-gray-800' : 'text-gray-400'
                        )}
                      >
                        财务审批
                      </p>
                      <p className="text-gray-400">
                        {needTwoLevel ? '二级审批（必审）' : '二级审批（可选）'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="sticky bottom-6 mt-8 rounded-3xl bg-white/95 backdrop-blur border border-gray-100 px-6 py-4 shadow-xl shadow-gray-900/5">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4 text-xs text-gray-500">
              {!allRequiredFilled && (
                <span className="flex items-center gap-1.5 text-amber-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  请填写所有必填项
                </span>
              )}
              {!invoiceVerified && allRequiredFilled && (
                <span className="flex items-center gap-1.5 text-amber-600">
                  <Shield className="h-3.5 w-3.5" />
                  请完成发票核验
                </span>
              )}
              {canSubmit && (
                <span className="flex items-center gap-1.5 text-emerald-600 font-medium">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  所有信息已就绪，可以提交
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleSaveDraft}
                className="inline-flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-all"
              >
                <Save className="h-4 w-4" />
                暂存为草稿
              </button>
              <button
                onClick={handleSubmit}
                disabled={!canSubmit}
                className={cn(
                  'inline-flex items-center gap-2 rounded-xl px-7 py-2.5 text-sm font-semibold transition-all',
                  canSubmit
                    ? 'bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 text-white shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/30 hover:-translate-y-0.5'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                )}
              >
                {isSubmitting ? (
                  <>
                    <div className="h-4 w-4 rounded-full border-2 border-white border-t-transparent animate-spin" />
                    提交中...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    提交审批
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
