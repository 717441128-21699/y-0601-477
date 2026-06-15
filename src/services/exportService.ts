import type { Reimbursement, User, Department } from '@/types';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { STATUS_LABELS } from '@/utils/constants';

interface CSVColumn {
  key: string;
  label: string;
}

function escapeCSVValue(value: unknown): string {
  if (value === null || value === undefined) return '';
  const str = typeof value === 'string' ? value : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportToCSV<T extends Record<string, unknown>>(
  data: T[],
  columns: CSVColumn[],
  filename: string
): void {
  if (!columns || columns.length === 0) {
    console.warn('exportToCSV: columns array is empty');
    return;
  }

  const headerRow = columns.map((col) => escapeCSVValue(col.label)).join(',');
  const dataRows = (data || []).map((row) =>
    columns.map((col) => escapeCSVValue(row[col.key])).join(',')
  );

  const csvContent = [headerRow, ...dataRows].join('\r\n');
  const bom = '\uFEFF';
  const finalContent = bom + csvContent;

  const blob = new Blob([finalContent], {
    type: 'text/csv;charset=utf-8;',
  });

  const safeFilename = filename || `export_${formatDate(new Date())}`;
  const finalFilename = safeFilename.endsWith('.csv') ? safeFilename : `${safeFilename}.csv`;

  if ((navigator as any).msSaveBlob) {
    (navigator as any).msSaveBlob(blob, finalFilename);
    return;
  }

  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', finalFilename);
  link.setAttribute('target', '_blank');
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 100);
}

export function exportReimbursementsToExcel(
  reimbursements: Reimbursement[],
  users: User[],
  departments: Department[]
): void {
  const getUser = (id: string) => users.find((u) => u.id === id);
  const getDept = (id: string) => departments.find((d) => d.id === id);

  const columns: CSVColumn[] = [
    { key: 'no', label: '序号' },
    { key: 'id', label: '报销单号' },
    { key: 'title', label: '费用说明' },
    { key: 'applicantName', label: '申请人' },
    { key: 'applicantEmail', label: '申请人邮箱' },
    { key: 'departmentName', label: '所属部门' },
    { key: 'expenseTypeName', label: '费用类型' },
    { key: 'amount', label: '报销金额(元)' },
    { key: 'taxAmount', label: '税额(元)' },
    { key: 'totalAmount', label: '价税合计(元)' },
    { key: 'status', label: '状态' },
    { key: 'approvalLevel', label: '审批层级' },
    { key: 'overBudget', label: '是否超预算' },
    { key: 'reason', label: '报销事由' },
    { key: 'rejectionReason', label: '驳回原因' },
    { key: 'invoiceCount', label: '发票张数' },
    { key: 'createdAt', label: '创建时间' },
    { key: 'submittedAt', label: '提交时间' },
    { key: 'paidAt', label: '支付时间' },
    { key: 'paymentMethod', label: '支付方式' },
    { key: 'transactionId', label: '交易流水号' },
    { key: 'payerName', label: '支付人' },
    { key: 'paymentRemark', label: '支付备注' },
  ];

  const data = reimbursements.map((r, index) => {
    const applicant = getUser(r.applicantId);
    const dept = getDept(r.departmentId);
    const payer = r.paymentRecord?.payerId ? getUser(r.paymentRecord.payerId) : null;
    const statusCfg = STATUS_LABELS[r.status];
    const approvalLabels = ['待提交', '主管审批', '财务审批', '审批完成'];

    return {
      no: index + 1,
      id: r.id.toUpperCase(),
      title: r.title,
      applicantName: applicant?.name || '',
      applicantEmail: applicant?.email || '',
      departmentName: dept?.name || '',
      expenseTypeName: r.expenseTypeId,
      amount: r.amount.toFixed(2),
      taxAmount: r.taxAmount.toFixed(2),
      totalAmount: r.totalAmount.toFixed(2),
      status: statusCfg?.label || r.status,
      approvalLevel: approvalLabels[r.approvalLevel] || `第${r.approvalLevel}级`,
      overBudget: r.overBudget ? '是' : '否',
      reason: r.reason,
      rejectionReason: r.rejectionReason || '',
      invoiceCount: r.invoices.length,
      createdAt: r.createdAt ? formatDate(r.createdAt) : '',
      submittedAt: r.submittedAt ? formatDate(r.submittedAt) : '',
      paidAt: r.paymentRecord?.paidAt ? formatDate(r.paymentRecord.paidAt) : '',
      paymentMethod: r.paymentRecord?.paymentMethod || '',
      transactionId: r.paymentRecord?.transactionId || '',
      payerName: payer?.name || '',
      paymentRemark: r.paymentRecord?.remark || '',
    };
  });

  const summaryColumns: CSVColumn[] = [
    { key: 'label', label: '统计项' },
    { key: 'value', label: '统计值' },
  ];

  const totalRecords = reimbursements.length;
  const totalAmount = reimbursements.reduce((s, r) => s + r.totalAmount, 0);
  const totalTax = reimbursements.reduce((s, r) => s + r.taxAmount, 0);
  const totalInvoices = reimbursements.reduce((s, r) => s + r.invoices.length, 0);
  const paidRecords = reimbursements.filter((r) => r.status === 'paid').length;
  const approvedRecords = reimbursements.filter((r) => r.status === 'approved').length;
  const rejectedRecords = reimbursements.filter((r) => r.status === 'rejected').length;
  const pendingRecords = totalRecords - paidRecords - approvedRecords - rejectedRecords;

  const summaryData = [
    { label: '总记录数', value: `${totalRecords} 条` },
    { label: '总报销金额', value: formatCurrency(totalAmount) },
    { label: '总税额', value: formatCurrency(totalTax) },
    { label: '发票总张数', value: `${totalInvoices} 张` },
    { label: '已支付', value: `${paidRecords} 条` },
    { label: '待支付', value: `${approvedRecords} 条` },
    { label: '审批中', value: `${pendingRecords} 条` },
    { label: '已驳回', value: `${rejectedRecords} 条` },
    { label: '导出时间', value: new Date().toLocaleString('zh-CN') },
  ];

  const headerRow = columns.map((col) => escapeCSVValue(col.label)).join(',');
  const dataRows = data.map((row) =>
    columns.map((col) => escapeCSVValue(row[col.key as keyof typeof row])).join(',')
  );
  const summaryHeader = summaryColumns.map((col) => escapeCSVValue(col.label)).join(',');
  const summaryRows = summaryData.map((row) =>
    summaryColumns.map((col) => escapeCSVValue(row[col.key as keyof typeof row])).join(',')
  );

  const emptyRow = ','.repeat(columns.length - 1);
  const csvContent = [
    headerRow,
    ...dataRows,
    '',
    emptyRow,
    '',
    '===== 统计汇总 =====',
    summaryHeader,
    ...summaryRows,
  ].join('\r\n');

  const bom = '\uFEFF';
  const finalContent = bom + csvContent;

  const blob = new Blob([finalContent], {
    type: 'text/csv;charset=utf-8;',
  });

  const timestamp = formatDate(new Date());
  const finalFilename = `报销明细_${timestamp}.csv`;

  if ((navigator as any).msSaveBlob) {
    (navigator as any).msSaveBlob(blob, finalFilename);
    return;
  }

  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);

  link.setAttribute('href', url);
  link.setAttribute('download', finalFilename);
  link.setAttribute('target', '_blank');
  link.style.visibility = 'hidden';

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 100);
}
