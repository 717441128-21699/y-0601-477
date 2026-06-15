import { useState, useMemo, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Clock,
  CheckCircle2,
  ListChecks,
  AlertTriangle,
  Filter,
  Search,
  ChevronDown,
  CheckSquare,
  Square,
  Eye,
  ThumbsUp,
  ThumbsDown,
  ShieldCheck,
  Calendar,
  Wallet,
  Timer,
  Building2,
} from 'lucide-react';
import type { Reimbursement, User, Department, ReimbursementStatus } from '@/types';
import { useAuthStore, useDataStore, useNotificationStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate, formatHoursAgo } from '@/utils/formatters';
import { STATUS_LABELS, ROLE_LABELS, APPROVAL_TIMEOUT_HOURS } from '@/utils/constants';
import Badge from '@/components/common/Badge';
import Button from '@/components/common/Button';
import StatCard from '@/components/common/StatCard';
import Modal from '@/components/common/Modal';

type TabKey = 'pending' | 'done' | 'all' | 'timeout';

const TABS: { key: TabKey; label: string }[] = [
  { key: 'pending', label: '待我审批' },
  { key: 'done', label: '我已审批' },
  { key: 'all', label: '全部审批' },
  { key: 'timeout', label: '超时预警' },
];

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

export default function ApprovalCenterPage() {
  const navigate = useNavigate();
  const { currentUser } = useAuthStore();
  const { reimbursements, users, departments, processApproval, escalateApproval } = useDataStore();
  const { addNotification } = useNotificationStore();

  const [activeTab, setActiveTab] = useState<TabKey>('pending');
  const [filterDept, setFilterDept] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [amountMin, setAmountMin] = useState('');
  const [amountMax, setAmountMax] = useState('');
  const [filterLevel, setFilterLevel] = useState('');
  const [searchText, setSearchText] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'approve' | 'reject'>('approve');
  const [modalTarget, setModalTarget] = useState<{ type: 'single' | 'batch'; id?: string; ids?: string[] }>({ type: 'single' });
  const [approvalComment, setApprovalComment] = useState('');
  const [rejectReason, setRejectReason] = useState('');

  const getUserName = (id: string): string => {
    const u = users.find((x: User) => x.id === id);
    return u?.name || '-';
  };

  const getDeptName = (id: string): string => {
    const d = departments.find((x: Department) => x.id === id);
    return d?.name || '-';
  };

  const getWaitHours = (r: Reimbursement): number => {
    if (!r.submittedAt) return 0;
    const start = new Date(r.submittedAt).getTime();
    return Math.floor((Date.now() - start) / (1000 * 60 * 60));
  };

  const isApproverOf = (r: Reimbursement): boolean => {
    if (!currentUser) return false;
    if (r.status === 'submitted' || (r.status === 'approving' && r.approvalLevel === 0)) {
      return currentUser.role === 'supervisor' && currentUser.departmentId === r.departmentId;
    }
    if (r.status === 'approving' && r.approvalLevel >= 1) {
      return currentUser.role === 'finance' || currentUser.role === 'ceo';
    }
    return false;
  };

  const hasApproved = (r: Reimbursement): boolean => {
    if (!currentUser) return false;
    return r.approvalRecords.some((ar) => ar.approverId === currentUser.id);
  };

  const baseList = useMemo(() => {
    return reimbursements.filter((r: Reimbursement) => r.status !== 'draft');
  }, [reimbursements]);

  const pendingList = useMemo(() => baseList.filter((r) => isApproverOf(r)), [baseList, isApproverOf]);
  const doneList = useMemo(() => baseList.filter((r) => hasApproved(r)), [baseList, hasApproved]);
  const timeoutList = useMemo(() => baseList.filter((r) => {
    if (r.status !== 'submitted' && r.status !== 'approving') return false;
    return getWaitHours(r) >= APPROVAL_TIMEOUT_HOURS;
  }), [baseList]);

  const tabData = useMemo<Reimbursement[]>(() => {
    switch (activeTab) {
      case 'pending': return pendingList;
      case 'done': return doneList;
      case 'timeout': return timeoutList;
      case 'all': return baseList;
    }
  }, [activeTab, pendingList, doneList, timeoutList, baseList]);

  const filteredList = useMemo(() => {
    let list = [...tabData];
    if (filterDept) list = list.filter((r) => r.departmentId === filterDept);
    if (dateFrom) list = list.filter((r) => (r.submittedAt || r.createdAt) >= dateFrom);
    if (dateTo) list = list.filter((r) => (r.submittedAt || r.createdAt) <= dateTo + 'T23:59:59');
    const min = parseFloat(amountMin);
    const max = parseFloat(amountMax);
    if (!isNaN(min)) list = list.filter((r) => r.totalAmount >= min);
    if (!isNaN(max)) list = list.filter((r) => r.totalAmount <= max);
    if (filterLevel) {
      list = list.filter((r) => {
        if (filterLevel === '1') return r.status === 'submitted' || (r.status === 'approving' && r.approvalLevel === 0);
        if (filterLevel === '2') return r.status === 'approving' && r.approvalLevel >= 1;
        if (filterLevel === 'escalate') return getWaitHours(r) >= APPROVAL_TIMEOUT_HOURS;
        return true;
      });
    }
    if (searchText.trim()) {
      const s = searchText.trim().toLowerCase();
      list = list.filter((r) =>
        r.id.toLowerCase().includes(s) ||
        r.title.toLowerCase().includes(s) ||
        getUserName(r.applicantId).toLowerCase().includes(s)
      );
    }
    return list;
  }, [tabData, filterDept, dateFrom, dateTo, amountMin, amountMax, filterLevel, searchText, users]);

  const findLast = <T,>(arr: T[], predicate: (x: T) => boolean): T | undefined => {
    for (let i = arr.length - 1; i >= 0; i--) {
      if (predicate(arr[i])) return arr[i];
    }
    return undefined;
  };

  const stats = useMemo(() => {
    const pending = pendingList.length;
    const today = new Date().toDateString();
    const todayApproved = doneList.filter((r) => {
      const ar = findLast(r.approvalRecords, (x) => x.approverId === currentUser?.id);
      return ar && new Date(ar.createdAt).toDateString() === today;
    }).length;
    const timeout = timeoutList.length;
    const avgHours = doneList.length > 0
      ? Math.round(doneList.reduce((s, r) => {
          const ar = findLast(r.approvalRecords, (x) => x.approverId === currentUser?.id);
          if (!ar || !r.submittedAt) return s;
          return s + (new Date(ar.createdAt).getTime() - new Date(r.submittedAt).getTime()) / (1000 * 60 * 60);
        }, 0) / doneList.length)
      : 0;
    return { pending, todayApproved, timeout, avgHours };
  }, [pendingList, doneList, timeoutList, currentUser]);

  const allSelected = filteredList.length > 0 && filteredList.every((r) => selectedIds.has(r.id));
  const someSelected = selectedIds.size > 0 && !allSelected;

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredList.map((r) => r.id)));
    }
  };

  const openApproveModal = (r?: Reimbursement) => {
    setModalMode('approve');
    setModalTarget(r ? { type: 'single', id: r.id } : { type: 'batch', ids: Array.from(selectedIds) });
    setApprovalComment('');
    setRejectReason('');
    setModalOpen(true);
  };

  const openRejectModal = (r?: Reimbursement) => {
    setModalMode('reject');
    setModalTarget(r ? { type: 'single', id: r.id } : { type: 'batch', ids: Array.from(selectedIds) });
    setApprovalComment('');
    setRejectReason('');
    setModalOpen(true);
  };

  const getApprovalLevel = (r: Reimbursement): 1 | 2 | 3 => {
    if (r.status === 'submitted' || (r.status === 'approving' && r.approvalLevel === 0)) {
      return 1;
    }
    if (r.status === 'approving' && r.approvalLevel >= 1) {
      return r.overBudget ? 2 : 2;
    }
    return 2;
  };

  const handleViewDetail = useCallback((r: Reimbursement) => {
    navigate(`/reimbursement/${r.id}`);
  }, [navigate]);

  const handleConfirmModal = () => {
    if (modalMode === 'reject' && !rejectReason.trim()) {
      alert('请填写驳回原因');
      return;
    }
    if (!currentUser) return;

    const ids = modalTarget.type === 'single' ? [modalTarget.id] : (modalTarget.ids || []);
    const action = modalMode === 'approve' ? 'approve' : 'reject';
    const results: { success: boolean; id: string; message: string }[] = [];

    for (const id of ids) {
      if (!id) continue;
      const r = reimbursements.find(x => x.id === id);
      if (!r) continue;

      const level = getApprovalLevel(r);
      const result = processApproval(
        id,
        currentUser.id,
        action,
        level,
        modalMode === 'approve' ? approvalComment : rejectReason,
        modalMode === 'reject' ? rejectReason : undefined
      );
      results.push({
        success: result.success,
        id,
        message: result.message,
      });
    }

    const successCount = results.filter(r => r.success).length;
    const failCount = results.filter(r => !r.success).length;

    setSelectedIds(new Set());
    setModalOpen(false);
    setApprovalComment('');
    setRejectReason('');

    if (failCount === 0) {
      alert(`成功${action === 'approve' ? '通过' : '驳回'} ${successCount} 项审批！`);
    } else {
      alert(`审批处理完成：成功 ${successCount} 项，失败 ${failCount} 项`);
    }
  };

  const handleEscalate = (r: Reimbursement) => {
    if (!currentUser) return;
    
    const result = escalateApproval(
      r.id,
      currentUser.id,
      `审批超时超过${APPROVAL_TIMEOUT_HOURS}小时，系统自动越级`
    );

    if (result.success) {
      alert(`已将「${r.title}」越级至上级审批`);
    } else {
      alert(result.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/30 p-6">
      <style>{`
        @keyframes pulse-border {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239,68,68,0.4); }
          50% { box-shadow: 0 0 0 6px rgba(239,68,68,0); }
        }
      `}</style>
      <div className="mx-auto max-w-[1600px]">
        <header className="mb-6">
          <div className="mb-2 flex items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-md shadow-emerald-500/20">
              <ShieldCheck className="h-5 w-5 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">审批中心</h1>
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
            title="待审批数"
            value={stats.pending}
            icon={<ListChecks className="w-6 h-6" />}
            colorScheme="warning"
            trend="需要处理"
          />
          <StatCard
            title="今日已批"
            value={stats.todayApproved}
            icon={<CheckCircle2 className="w-6 h-6" />}
            colorScheme="success"
            trend="今日完成"
          />
          <StatCard
            title="超时数"
            value={stats.timeout}
            icon={<AlertTriangle className="w-6 h-6" />}
            colorScheme="danger"
            trend={`超过${APPROVAL_TIMEOUT_HOURS}小时`}
          />
          <StatCard
            title="平均审批时长"
            value={`${stats.avgHours}h`}
            icon={<Timer className="w-6 h-6" />}
            colorScheme="primary"
            trend="历史数据"
          />
        </div>

        <div className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden mb-6">
          <div className="px-6 pt-5 pb-2 border-b border-gray-100 overflow-x-auto">
            <div className="flex items-center gap-1 min-w-max">
              {TABS.map((tab) => {
                const isActive = activeTab === tab.key;
                const count = tab.key === 'pending' ? pendingList.length :
                  tab.key === 'done' ? doneList.length :
                  tab.key === 'timeout' ? timeoutList.length :
                  baseList.length;
                return (
                  <button
                    key={tab.key}
                    onClick={() => {
                      setActiveTab(tab.key);
                      setSelectedIds(new Set());
                    }}
                    className={cn(
                      'relative flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-xl transition-all',
                      isActive
                        ? 'text-emerald-700 bg-emerald-50'
                        : 'text-gray-500 hover:text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={cn(
                        'inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-semibold',
                        isActive
                          ? 'bg-emerald-100 text-emerald-700'
                          : 'bg-gray-100 text-gray-500',
                        tab.key === 'timeout' && count > 0 && !isActive && 'bg-red-100 text-red-600'
                      )}
                    >
                      {count}
                    </span>
                    {isActive && (
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-8 h-0.5 bg-emerald-500 rounded-t-full" />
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
                    onChange={(e) => setFilterDept(e.target.value)}
                    className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2 pr-8 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all cursor-pointer"
                  >
                    <option value="">全部部门</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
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
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all"
                />
              </div>

              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">结束日期</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all"
                />
              </div>

              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">金额区间（¥）</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    value={amountMin}
                    onChange={(e) => setAmountMin(e.target.value)}
                    placeholder="最小"
                    step="0.01"
                    min="0"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all"
                  />
                  <span className="text-gray-400 text-xs">~</span>
                  <input
                    type="number"
                    value={amountMax}
                    onChange={(e) => setAmountMax(e.target.value)}
                    placeholder="最大"
                    step="0.01"
                    min="0"
                    className="w-full rounded-lg border border-gray-200 px-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all"
                  />
                </div>
              </div>

              <div className="flex-1 min-w-[140px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">审批级别</label>
                <div className="relative">
                  <select
                    value={filterLevel}
                    onChange={(e) => setFilterLevel(e.target.value)}
                    className="w-full appearance-none rounded-lg border border-gray-200 bg-white px-3 py-2 pr-8 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all cursor-pointer"
                  >
                    <option value="">全部级别</option>
                    <option value="1">1级（主管审批）</option>
                    <option value="2">2级（财务审批）</option>
                    <option value="escalate">越级（超时）</option>
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                </div>
              </div>

              <div className="flex-1 min-w-[220px]">
                <label className="block text-xs font-medium text-gray-600 mb-1.5">搜索</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="单号 / 标题 / 申请人"
                    className="w-full rounded-lg border border-gray-200 pl-9 pr-3 py-2 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all"
                  />
                </div>
              </div>
            </div>
          </div>

          {activeTab === 'pending' && (
            <div className="px-6 py-3 bg-gradient-to-r from-emerald-50/50 to-white border-b border-gray-100 flex items-center justify-between flex-wrap gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <button
                  onClick={toggleSelectAll}
                  className={cn(
                    'flex items-center justify-center w-5 h-5 rounded transition-all',
                    allSelected ? 'text-emerald-600' : someSelected ? 'text-emerald-500' : 'text-gray-300 hover:text-gray-400'
                  )}
                >
                  {allSelected || someSelected ? (
                    <CheckSquare className="w-5 h-5 fill-emerald-50 text-emerald-600" strokeWidth={1.5} />
                  ) : (
                    <Square className="w-5 h-5" strokeWidth={1.5} />
                  )}
                </button>
                <span className="text-sm text-gray-600">
                  全选
                  {selectedIds.size > 0 && (
                    <span className="ml-2 text-emerald-600 font-medium">
                      已选 {selectedIds.size} 项
                    </span>
                  )}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={<ThumbsDown className="w-4 h-4" />}
                  onClick={() => openRejectModal()}
                  disabled={selectedIds.size === 0}
                >
                  批量驳回
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<ThumbsUp className="w-4 h-4" />}
                  onClick={() => openApproveModal()}
                  disabled={selectedIds.size === 0}
                  className="!bg-gradient-to-r !from-emerald-500 !to-teal-600 hover:!shadow-emerald-500/30"
                >
                  批量通过
                </Button>
              </div>
            </div>
          )}

          <div className="p-6">
            {filteredList.length === 0 ? (
              <div className="py-16 text-center">
                <div className="w-20 h-20 mx-auto mb-4 rounded-2xl bg-gray-50 flex items-center justify-center">
                  <ListChecks className="w-10 h-10 text-gray-300" />
                </div>
                <p className="text-gray-500 font-medium">暂无审批数据</p>
                <p className="text-xs text-gray-400 mt-1">当前筛选条件下没有需要处理的审批</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredList.map((r) => {
                  const waitH = getWaitHours(r);
                  const isTimeoutCard = waitH >= APPROVAL_TIMEOUT_HOURS && (r.status === 'submitted' || r.status === 'approving');
                  const isSelected = selectedIds.has(r.id);
                  const level = r.status === 'submitted' || (r.status === 'approving' && r.approvalLevel === 0) ? '1级' : '2级';

                  return (
                    <div
                      key={r.id}
                      className={cn(
                        'relative rounded-2xl border p-5 bg-white transition-all hover:shadow-lg',
                        isTimeoutCard
                          ? 'border-red-300 hover:border-red-400'
                          : isSelected
                          ? 'border-emerald-300 ring-2 ring-emerald-200 bg-emerald-50/30'
                          : 'border-gray-100 hover:border-gray-200'
                      )}
                      style={isTimeoutCard ? { animation: 'pulse-border 2s ease-in-out infinite' } : undefined}
                    >
                      {isTimeoutCard && (
                        <div className="absolute -top-2.5 -right-2.5 z-10">
                          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-red-500 text-white text-[10px] font-bold shadow-md shadow-red-500/30">
                            <AlertTriangle className="w-3 h-3" />
                            超时{waitH}h
                          </div>
                        </div>
                      )}

                      {activeTab === 'pending' && (
                        <div className="absolute top-4 left-4 z-10">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelect(r.id);
                            }}
                            className={cn(
                              'flex items-center justify-center w-5 h-5 rounded transition-all bg-white shadow-sm',
                              isSelected ? 'text-emerald-600' : 'text-gray-300 hover:text-gray-400'
                            )}
                          >
                            {isSelected ? (
                              <CheckSquare className="w-5 h-5 fill-emerald-50 text-emerald-600" strokeWidth={1.5} />
                            ) : (
                              <Square className="w-5 h-5" strokeWidth={1.5} />
                            )}
                          </button>
                        </div>
                      )}

                      <div className="flex items-start gap-3 mb-4 pl-0">
                        <div className="relative shrink-0 ml-0">
                          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-white text-base font-bold shadow-sm">
                            {getUserName(r.applicantId).charAt(0)}
                          </div>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <h4 className="font-semibold text-gray-900 truncate">
                              {getUserName(r.applicantId)}
                            </h4>
                            <Badge
                              text={STATUS_LABELS[r.status].label}
                              variant={getStatusVariant(r.status)}
                              className="!px-2 !py-0.5 !text-[10px] shrink-0"
                            />
                          </div>
                          <div className="flex items-center gap-1.5 text-xs text-gray-500">
                            <Building2 className="w-3 h-3" />
                            <span className="truncate">{getDeptName(r.departmentId)}</span>
                            <span className="text-gray-300">·</span>
                            <span>{level}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mb-3">
                        <h5 className="text-sm font-semibold text-gray-800 mb-1 line-clamp-1">
                          {r.title}
                        </h5>
                        <p className="text-xs text-gray-500 line-clamp-2 min-h-[32px]">
                          {r.reason}
                        </p>
                      </div>

                      <div className="flex items-center justify-between py-2.5 border-y border-gray-50 mb-3">
                        <div className="flex items-center gap-1.5">
                          <Wallet className="w-3.5 h-3.5 text-primary-500" />
                          <span className="text-lg font-bold text-primary-700 font-number">
                            {formatCurrency(r.totalAmount)}
                          </span>
                        </div>
                        <div className={cn(
                          'flex items-center gap-1 text-xs font-medium',
                          isTimeoutCard ? 'text-red-600' : 'text-amber-600'
                        )}>
                          <Clock className="w-3.5 h-3.5" />
                          <span>等待 {waitH}h</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3 h-3" />
                          <span>{formatDate(r.submittedAt || r.createdAt)}</span>
                        </div>
                        <span className="font-mono text-[10px] text-gray-400 bg-gray-50 px-2 py-0.5 rounded">
                          {r.id}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleViewDetail(r)}
                          className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 text-gray-600 text-xs font-medium hover:border-primary-300 hover:text-primary-600 hover:bg-primary-50 transition-all"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          详情
                        </button>
                        {activeTab === 'timeout' && isTimeoutCard && isApproverOf(r) && (
                          <button
                            onClick={() => handleEscalate(r)}
                            className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-700 text-xs font-medium hover:bg-amber-100 hover:border-amber-400 transition-all"
                          >
                            <Timer className="w-3.5 h-3.5" />
                            越级
                          </button>
                        )}
                        {activeTab === 'pending' && isApproverOf(r) && (
                          <>
                            <button
                              onClick={() => openRejectModal(r)}
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-medium hover:bg-red-50 hover:border-red-300 transition-all"
                            >
                              <ThumbsDown className="w-3.5 h-3.5" />
                              驳回
                            </button>
                            <button
                              onClick={() => openApproveModal(r)}
                              className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white text-xs font-medium shadow-sm shadow-emerald-500/20 hover:shadow-md hover:shadow-emerald-500/30 hover:-translate-y-0.5 transition-all"
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              通过
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={`${modalMode === 'approve' ? '确认通过审批' : '确认驳回申请'}（${modalTarget.type === 'single' ? '单个' : `批量 ${modalTarget.ids?.length || 0} 项`}）`}
          size="md"
          footer={
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                onClick={() => setModalOpen(false)}
              >
                取消
              </Button>
              <Button
                variant={modalMode === 'approve' ? 'primary' : 'danger'}
                onClick={handleConfirmModal}
                className={modalMode === 'approve' ? '!bg-gradient-to-r !from-emerald-500 !to-teal-600 hover:!shadow-emerald-500/30' : ''}
              >
                {modalMode === 'approve' ? '确认通过' : '确认驳回'}
              </Button>
            </div>
          }
        >
          <div className="space-y-5">
            {modalMode === 'approve' ? (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  审批意见
                  <span className="ml-1 text-xs font-normal text-gray-400">（选填）</span>
                </label>
                <textarea
                  value={approvalComment}
                  onChange={(e) => setApprovalComment(e.target.value)}
                  placeholder="请输入审批意见，如：同意报销、情况属实等..."
                  rows={4}
                  className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 transition-all resize-none"
                />
              </div>
            ) : (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-red-500" />
                  驳回原因
                  <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="请详细说明驳回原因，便于申请人了解并修改..."
                  rows={4}
                  className="w-full rounded-xl border border-red-200 bg-red-50/30 px-4 py-3 text-sm outline-none focus:border-red-500 focus:ring-2 focus:ring-red-500/10 transition-all resize-none"
                />
                {!rejectReason.trim() && (
                  <p className="mt-1.5 text-xs text-red-500">驳回原因必填</p>
                )}
              </div>
            )}

            <div className="rounded-xl bg-gray-50 p-3">
              <p className="text-xs font-medium text-gray-600 mb-2">
                {modalTarget.type === 'single' ? '目标报销单：' : '目标报销单列表：'}
              </p>
              <div className="space-y-1.5 max-h-32 overflow-y-auto">
                {(modalTarget.type === 'single' ? [modalTarget.id] : (modalTarget.ids || []))
                  .map((id) => {
                    const r = reimbursements.find((x) => x.id === id);
                    if (!r) return null;
                    return (
                      <div key={id} className="flex items-center justify-between text-xs bg-white px-2.5 py-1.5 rounded-lg border border-gray-100">
                        <span className="truncate text-gray-700 font-medium">{r.title}</span>
                        <span className="shrink-0 ml-2 font-number text-primary-600 font-semibold">
                          {formatCurrency(r.totalAmount)}
                        </span>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}
