import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Search,
  Filter,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Wallet,
  CreditCard,
  Clock,
  ChevronDown,
  Building2,
} from 'lucide-react';
import type { Reimbursement, ReimbursementStatus, User, Department, ExpenseType } from '@/types';
import { useAuthStore, useDataStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { STATUS_LABELS, ROLE_LABELS } from '@/utils/constants';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import DataTable, { type TableColumn, type RowAction } from '@/components/common/DataTable';
import StatCard from '@/components/common/StatCard';
import ProgressBar from '@/components/common/ProgressBar';

const STATUS_TABS: { key: ReimbursementStatus | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'draft', label: '草稿' },
  { key: 'submitted', label: '已提交' },
  { key: 'approving', label: '审批中' },
  { key: 'approved', label: '已批准' },
  { key: 'rejected', label: '已驳回' },
  { key: 'paid', label: '已支付' },
];

const PAGE_SIZE = 10;

function getStatusVariant(status: ReimbursementStatus): 'success' | 'warning' | 'danger' | 'primary' | 'info' | 'gray' {
  const map: Record<ReimbursementStatus, 'success' | 'warning' | 'danger' | 'primary' | 'info' | 'gray'> = {
    draft: 'gray',
    submitted: 'primary',
    approving: 'warning',
    approved: 'success',
    rejected: 'danger',
    paid: 'success',
  };
  return map[status];
}

function getApprovalProgress(reimb: Reimbursement): number {
  if (reimb.status === 'draft') return 0;
  if (reimb.status === 'submitted') return 20;
  if (reimb.status === 'approving') {
    return reimb.approvalLevel === 1 ? 40 : 60;
  }
  if (reimb.status === 'approved') return 80;
  if (reimb.status === 'paid') return 100;
  if (reimb.status === 'rejected') return 0;
  return 0;
}

export default function ReimbursementListPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { reimbursements, users, departments, expenseTypes, updateReimbursement } = useDataStore();

  const [activeStatus, setActiveStatus] = useState<ReimbursementStatus | 'all'>('all');
  const [filterDept, setFilterDept] = useState('');
  const [filterExpenseType, setFilterExpenseType] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [amountMin, setAmountMin] = useState('');
  const [amountMax, setAmountMax] = useState('');
  const [searchText, setSearchText] = useState('');
  const [page, setPage] = useState(1);

  const getUserName = (id: string): string => {
    const u = users.find((x: User) => x.id === id);
    return u?.name || '-';
  };

  const getDeptName = (id: string): string => {
    const d = departments.find((x: Department) => x.id === id);
    return d?.name || '-';
  };

  const getExpenseTypeName = (id: string): string => {
    const e = expenseTypes.find((x: ExpenseType) => x.id === id);
    return e?.name || '-';
  };

  const filteredReimbursements = useMemo(() => {
    let list = [...reimbursements];

    if (currentUser) {
      if (currentUser.role === 'employee') {
        list = list.filter((r: Reimbursement) => r.applicantId === currentUser.id);
      } else if (currentUser.role === 'supervisor') {
        list = list.filter((r: Reimbursement) => r.departmentId === currentUser.departmentId);
      }
    }

    if (activeStatus !== 'all') {
      list = list.filter((r: Reimbursement) => r.status === activeStatus);
    }
    if (filterDept) {
      list = list.filter((r: Reimbursement) => r.departmentId === filterDept);
    }
    if (filterExpenseType) {
      list = list.filter((r: Reimbursement) => r.expenseTypeId === filterExpenseType);
    }
    if (dateFrom) {
      list = list.filter((r: Reimbursement) => (r.submittedAt || r.createdAt) >= dateFrom);
    }
    if (dateTo) {
      list = list.filter((r: Reimbursement) => (r.submittedAt || r.createdAt) <= dateTo + 'T23:59:59');
    }
    const min = parseFloat(amountMin);
    const max = parseFloat(amountMax);
    if (!isNaN(min)) {
      list = list.filter((r: Reimbursement) => r.totalAmount >= min);
    }
    if (!isNaN(max)) {
      list = list.filter((r: Reimbursement) => r.totalAmount <= max);
    }
    if (searchText.trim()) {
      const s = searchText.trim().toLowerCase();
      list = list.filter((r: Reimbursement) =>
        r.id.toLowerCase().includes(s) ||
        r.title.toLowerCase().includes(s) ||
        getUserName(r.applicantId).toLowerCase().includes(s)
      );
    }

    return list;
  }, [reimbursements, currentUser, activeStatus, filterDept, filterExpenseType, dateFrom, dateTo, amountMin, amountMax, searchText, users]);

  const totalPages = Math.max(1, Math.ceil(filteredReimbursements.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedData = filteredReimbursements.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const stats = useMemo(() => {
    const totalCount = filteredReimbursements.length;
    const totalAmount = filteredReimbursements.reduce((s: number, r: Reimbursement) => s + r.totalAmount, 0);
    const paidAmount = filteredReimbursements
      .filter((r: Reimbursement) => r.status === 'paid')
      .reduce((s: number, r: Reimbursement) => s + r.totalAmount, 0);
    const approvingCount = filteredReimbursements.filter(
      (r: Reimbursement) => r.status === 'submitted' || r.status === 'approving'
    ).length;
    return { totalCount, totalAmount, paidAmount, approvingCount };
  }, [filteredReimbursements]);

  const handleReset = () => {
    setActiveStatus('all');
    setFilterDept('');
    setFilterExpenseType('');
    setDateFrom('');
    setDateTo('');
    setAmountMin('');
    setAmountMax('');
    setSearchText('');
    setPage(1);
  };

  const handleViewDetail = useCallback((row: Reimbursement) => {
    navigate(`/reimbursement/${row.id}`);
  }, [navigate]);

  const handleEdit = useCallback((row: Reimbursement) => {
    navigate('/reimbursement/new');
  }, [navigate]);

  const handleWithdraw = useCallback((row: Reimbursement) => {
    if (confirm(`确定要撤回报销单 ${row.id.toUpperCase()} 吗？`)) {
      const result = updateReimbursement(row.id, { status: 'draft' });
      if (result) {
        alert('撤回报销单成功！');
      }
    }
  }, [updateReimbursement]);

  const columns: TableColumn<Reimbursement>[] = [
    {
      key: 'id',
      title: '单号',
      width: 160,
      render: (row) => (
        <button
          onClick={() => handleViewDetail(row)}
          className="text-primary-600 hover:text-primary-800 font-mono text-xs font-semibold hover:underline"
        >
          {row.id.toUpperCase()}
        </button>
      ),
    },
    {
      key: 'title',
      title: '标题',
      width: 200,
      render: (row) => (
        <span className="font-medium text-surface-800 truncate block max-w-[190px]" title={row.title}>
          {row.title}
        </span>
      ),
    },
    {
      key: 'applicantId',
      title: '申请人',
      width: 100,
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-xs font-medium shrink-0">
            {getUserName(row.applicantId).charAt(0)}
          </div>
          <span className="text-sm text-surface-700">{getUserName(row.applicantId)}</span>
        </div>
      ),
    },
    {
      key: 'departmentId',
      title: '部门',
      width: 110,
      render: (row) => (
        <span className="text-sm text-surface-600">{getDeptName(row.departmentId)}</span>
      ),
    },
    {
      key: 'expenseTypeId',
      title: '费用类型',
      width: 100,
      render: (row) => (
        <span className="text-sm text-surface-600">{getExpenseTypeName(row.expenseTypeId)}</span>
      ),
    },
    {
      key: 'totalAmount',
      title: '金额',
      width: 120,
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="text-sm font-semibold text-surface-800 font-number">
          {formatCurrency(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      width: 100,
      align: 'center',
      render: (row) => (
        <Badge text={STATUS_LABELS[row.status].label} variant={getStatusVariant(row.status)} />
      ),
    },
    {
      key: 'approvalProgress',
      title: '审批进度',
      width: 160,
      render: (row) => (
        <ProgressBar
          percent={getApprovalProgress(row)}
          colorScheme={row.status === 'rejected' ? 'red' : row.status === 'paid' ? 'green' : 'yellow'}
          showLabel={false}
          height={6}
        />
      ),
    },
    {
      key: 'createdAt',
      title: '申请日期',
      width: 110,
      sortable: true,
      render: (row) => (
        <span className="text-sm text-surface-600">{formatDate(row.submittedAt || row.createdAt)}</span>
      ),
    },
  ];

  const rowActions = useMemo(() => {
    return (row: Reimbursement): RowAction<Reimbursement>[] => {
      const actions: RowAction<Reimbursement>[] = [
        {
          label: '查看详情',
          onClick: handleViewDetail,
          variant: 'primary',
        },
      ];
      if (currentUser?.role === 'employee' && currentUser.id === row.applicantId) {
        if (row.status === 'draft' || row.status === 'rejected') {
          actions.push({
            label: '继续编辑',
            onClick: handleEdit,
            variant: 'default',
          });
        }
        if (row.status === 'submitted') {
          actions.push({
            label: '撤回',
            onClick: handleWithdraw,
            variant: 'danger',
          });
        }
      }
      return actions;
    };
  }, [currentUser, handleViewDetail, handleEdit, handleWithdraw]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6">
      <div className="mx-auto max-w-[1600px]">
        <header className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-md shadow-blue-500/20">
              <ClipboardList className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">报销单列表</h1>
          </div>
          <p className="text-sm text-gray-500">
            {currentUser && (
              <>
                当前用户：<span className="font-medium text-gray-700">{currentUser.name}</span>
                （<span className="text-primary-600">{ROLE_LABELS[currentUser.role]}</span>）
              </>
            )}
          </p>
        </header>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 mb-6">
          <StatCard
            title="总单数"
            value={stats.totalCount}
            icon={<ClipboardList className="w-6 h-6" />}
            colorScheme="primary"
            trend="当前筛选结果"
          />
          <StatCard
            title="总金额"
            value={formatCurrency(stats.totalAmount)}
            icon={<Wallet className="w-6 h-6" />}
            colorScheme="success"
            trend="价税合计"
          />
          <StatCard
            title="已支付金额"
            value={formatCurrency(stats.paidAmount)}
            icon={<CreditCard className="w-6 h-6" />}
            colorScheme="primary"
            trend="已完成支付"
          />
          <StatCard
            title="审批中"
            value={stats.approvingCount}
            icon={<Clock className="w-6 h-6" />}
            colorScheme="warning"
            trend="等待处理"
          />
        </div>

        <div className="rounded-3xl bg-white border border-gray-100 shadow-sm mb-6 overflow-hidden">
          <div className="px-6 pt-5 pb-2 border-b border-gray-100 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              {STATUS_TABS.map((tab) => {
                const isActive = activeStatus === tab.key;
                const count = tab.key === 'all'
                  ? reimbursements.length
                  : reimbursements.filter((r: Reimbursement) => r.status === tab.key).length;
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveStatus(tab.key);
                      setPage(1);
                    }}
                    className={cn(
                      'relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all',
                      isActive
                        ? 'text-primary-700 bg-primary-50'
                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold',
                        isActive
                          ? 'bg-primary-100 text-primary-700'
                          : 'bg-gray-100 text-gray-500'
                      )}
                    >
                      {count}
                    </span>
                    {isActive && (
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-primary-500 rounded-t-full" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="px-6 py-4 bg-gradient-to-r from-gray-50/50 to-slate-50/50 border-b border-gray-100">
            <div className="flex flex-wrap items-end gap-4">
              <div className="flex items-center gap-2 min-w-[120px]">
                <Filter className="w-4 h-4 text-gray-400 shrink-0" />
                <span className="text-xs font-medium text-gray-500 shrink-0">筛选条件：</span>
              </div>

              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">部门</label>
                <div className="relative">
                  <select
                    value={filterDept}
                    onChange={(e) => {
                      setFilterDept(e.target.value);
                      setPage(1);
                    }}
                    className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2 pr-8 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all cursor-pointer"
                  >
                    <option value="">全部部门</option>
                    {departments.map((d: Department) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                </div>
              </div>

              <div className="flex-1 min-w-[160px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">费用类型</label>
                <div className="relative">
                  <select
                    value={filterExpenseType}
                    onChange={(e) => {
                      setFilterExpenseType(e.target.value);
                      setPage(1);
                    }}
                    className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2 pr-8 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all cursor-pointer"
                  >
                    <option value="">全部类型</option>
                    {expenseTypes.map((e: ExpenseType) => (
                      <option key={e.id} value={e.id}>{e.name}</option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                </div>
              </div>

              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">开始日期</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => {
                    setDateFrom(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all"
                />
              </div>

              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">结束日期</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => {
                    setDateTo(e.target.value);
                    setPage(1);
                  }}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all"
                />
              </div>

              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">金额范围（¥）</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={amountMin}
                    onChange={(e) => {
                      setAmountMin(e.target.value);
                      setPage(1);
                    }}
                    placeholder="最小"
                    step="0.01"
                    min="0"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all"
                  />
                  <span className="text-gray-400 text-xs">~</span>
                  <input
                    type="number"
                    value={amountMax}
                    onChange={(e) => {
                      setAmountMax(e.target.value);
                      setPage(1);
                    }}
                    placeholder="最大"
                    step="0.01"
                    min="0"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">搜索</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => {
                      setSearchText(e.target.value);
                      setPage(1);
                    }}
                    placeholder="单号 / 标题 / 申请人"
                    className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-sm outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/10 transition-all"
                  />
                </div>
              </div>

              <Button
                variant="secondary"
                size="md"
                icon={<RotateCcw className="w-4 h-4" />}
                onClick={handleReset}
              >
                重置
              </Button>
            </div>
          </div>

          <div className="p-6">
            <DataTable<Reimbursement>
              columns={columns}
              data={pagedData}
              rowKey={(row) => row.id}
              onRowClick={handleViewDetail}
              rowActions={rowActions}
            />

            {filteredReimbursements.length > 0 && (
              <div className="mt-5 flex items-center justify-between flex-wrap gap-4">
                <div className="text-sm text-gray-500">
                  共 <span className="font-semibold text-gray-700">{filteredReimbursements.length}</span> 条，
                  第 <span className="font-semibold text-primary-600">{currentPage}</span> / {totalPages} 页
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={cn(
                      'flex items-center justify-center w-9 h-9 rounded-lg border transition-all',
                      currentPage === 1
                        ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50'
                    )}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: totalPages }, (_, i) => i + 1).slice(
                    Math.max(0, Math.min(totalPages - 5, currentPage - 3)),
                    Math.max(5, Math.min(totalPages, currentPage + 2))
                  ).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPage(p)}
                      className={cn(
                        'flex items-center justify-center min-w-[36px] h-9 px-2 rounded-lg text-sm font-medium transition-all',
                        p === currentPage
                          ? 'bg-gradient-to-r from-primary-500 to-primary-600 text-white shadow-md shadow-primary-500/20'
                          : 'border border-gray-200 bg-white text-gray-600 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50'
                      )}
                    >
                      {p}
                    </button>
                  ))}
                  <button
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className={cn(
                      'flex items-center justify-center w-9 h-9 rounded-lg border transition-all',
                      currentPage === totalPages
                        ? 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed'
                        : 'border-gray-200 bg-white text-gray-600 hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50'
                    )}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
