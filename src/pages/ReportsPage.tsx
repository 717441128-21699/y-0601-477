import { useState, useMemo } from 'react';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  Calendar,
  Building2,
  FileSpreadsheet,
  FileDown,
  RefreshCw,
  ChevronUp,
  ChevronDown,
  X,
  Check,
  DollarSign,
  Users,
  FileText,
  Layers,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
} from 'lucide-react';
import type { Reimbursement, Department, ExpenseType } from '@/types';
import { useDataStore } from '@/store';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDate } from '@/utils/formatters';
import { STATUS_LABELS } from '@/utils/constants';
import StatCard from '@/components/common/StatCard';
import Button from '@/components/common/Button';
import DataTable, { type TableColumn } from '@/components/common/DataTable';
import BarChart from '@/components/charts/BarChart';
import PieChart from '@/components/charts/PieChart';
import LineChart from '@/components/charts/LineChart';
import Badge from '@/components/common/Badge';
import EmptyState from '@/components/common/EmptyState';
import { exportToCSV } from '@/services/exportService';

const PAGE_SIZE = 20;

interface FilterState {
  month: string;
  departments: string[];
  expenseTypes: string[];
  dateFrom: string;
  dateTo: string;
}

type SortKey = 'date' | 'amount' | 'status' | null;
type SortDir = 'asc' | 'desc';

export default function ReportsPage() {
  const { reimbursements, departments, expenseTypes, users } = useDataStore();

  const now = new Date();
  const defaultMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  const [filters, setFilters] = useState<FilterState>({
    month: defaultMonth,
    departments: [],
    expenseTypes: [],
    dateFrom: '',
    dateTo: '',
  });

  const [showDeptDropdown, setShowDeptDropdown] = useState(false);
  const [showExpDropdown, setShowExpDropdown] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortKey, setSortKey] = useState<SortKey>(null);
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [refreshKey, setRefreshKey] = useState(0);

  const getUserName = (id: string) => users.find((u) => u.id === id)?.name || '-';
  const getDeptName = (id: string) => departments.find((d) => d.id === id)?.name || '-';
  const getExpName = (id: string) => expenseTypes.find((e) => e.id === id)?.name || '-';

  const filteredReimbursements = useMemo(() => {
    return reimbursements.filter((r) => {
      if (filters.month) {
        const [y, m] = filters.month.split('-').map(Number);
        const rd = new Date(r.createdAt);
        if (rd.getFullYear() !== y || rd.getMonth() + 1 !== m) return false;
      }
      if (filters.departments.length > 0 && !filters.departments.includes(r.departmentId)) return false;
      if (filters.expenseTypes.length > 0 && !filters.expenseTypes.includes(r.expenseTypeId)) return false;
      if (filters.dateFrom && new Date(r.createdAt) < new Date(filters.dateFrom)) return false;
      if (filters.dateTo) {
        const to = new Date(filters.dateTo);
        to.setHours(23, 59, 59);
        if (new Date(r.createdAt) > to) return false;
      }
      return true;
    });
  }, [reimbursements, filters, refreshKey]);

  const overviewStats = useMemo(() => {
    const data = filteredReimbursements;
    const totalAmount = data.reduce((s, r) => s + r.totalAmount, 0);
    const deptCount = new Set(data.map((r) => r.departmentId)).size || 1;
    const count = data.length;

    const thisMonth = now.getMonth();
    const thisYear = now.getFullYear();
    const lastMonthData = reimbursements.filter((r) => {
      const d = new Date(r.createdAt);
      return (
        d.getFullYear() === thisYear &&
        d.getMonth() === (thisMonth === 0 ? 11 : thisMonth - 1)
      );
    });
    const lastMonthTotal = lastMonthData.reduce((s, r) => s + r.totalAmount, 0);

    const lastYearData = reimbursements.filter((r) => {
      const d = new Date(r.createdAt);
      return d.getFullYear() === thisYear - 1 && d.getMonth() === thisMonth;
    });
    const lastYearTotal = lastYearData.reduce((s, r) => s + r.totalAmount, 0);

    const yoy = lastYearTotal > 0 ? ((totalAmount - lastYearTotal) / lastYearTotal) * 100 : 0;
    const mom = lastMonthTotal > 0 ? ((totalAmount - lastMonthTotal) / lastMonthTotal) * 100 : 0;

    return {
      totalAmount,
      yoy,
      mom,
      deptAvg: totalAmount / deptCount,
      avgPerItem: count > 0 ? totalAmount / count : 0,
      count,
    };
  }, [filteredReimbursements, reimbursements]);

  const deptBarData = useMemo(() => {
    const map = new Map<string, number>();
    filteredReimbursements.forEach((r) => {
      const name = getDeptName(r.departmentId);
      map.set(name, (map.get(name) || 0) + r.totalAmount);
    });
    const entries = Array.from(map.entries());
    return {
      labels: entries.map(([l]) => l),
      datasets: [{ label: '费用金额', data: entries.map(([, v]) => v) }],
    };
  }, [filteredReimbursements]);

  const expPieData = useMemo(() => {
    const map = new Map<string, number>();
    filteredReimbursements.forEach((r) => {
      const name = getExpName(r.expenseTypeId);
      map.set(name, (map.get(name) || 0) + r.totalAmount);
    });
    const arr = Array.from(map.entries()).map(([label, value]) => ({ label, value }));
    return arr.length ? arr : [{ label: '暂无数据', value: 1 }];
  }, [filteredReimbursements]);

  const trendLineData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(`${d.getMonth() + 1}月`);
      const monthSum = reimbursements
        .filter((r) => {
          const rd = new Date(r.createdAt);
          return rd.getFullYear() === d.getFullYear() && rd.getMonth() === d.getMonth();
        })
        .reduce((s, r) => s + r.totalAmount, 0);
      data.push(monthSum);
    }
    return { labels, datasets: [{ label: '月度费用', data }] };
  }, [reimbursements]);

  const deptStackData = useMemo(() => {
    const depts = departments.slice(0, 4);
    const labels: string[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      labels.push(`${d.getMonth() + 1}月`);
    }
    const datasets = depts.map((dept) => ({
      label: dept.name,
      data: labels.map((_, idx) => {
        const d = new Date(now.getFullYear(), now.getMonth() - (5 - idx), 1);
        return reimbursements
          .filter((r) => {
            const rd = new Date(r.createdAt);
            return (
              r.departmentId === dept.id &&
              rd.getFullYear() === d.getFullYear() &&
              rd.getMonth() === d.getMonth()
            );
          })
          .reduce((s, r) => s + r.totalAmount, 0);
      }),
    }));
    return { labels, datasets };
  }, [departments, reimbursements]);

  const sortedTableData = useMemo(() => {
    let data = [...filteredReimbursements];
    if (sortKey) {
      data.sort((a, b) => {
        let av: string | number = '';
        let bv: string | number = '';
        if (sortKey === 'date') {
          av = new Date(a.createdAt).getTime();
          bv = new Date(b.createdAt).getTime();
        } else if (sortKey === 'amount') {
          av = a.totalAmount;
          bv = b.totalAmount;
        } else if (sortKey === 'status') {
          av = a.status;
          bv = b.status;
        }
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc' ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
      });
    }
    return data;
  }, [filteredReimbursements, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedTableData.length / PAGE_SIZE));
  const pagedData = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return sortedTableData.slice(start, start + PAGE_SIZE);
  }, [sortedTableData, currentPage]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const toggleDept = (id: string) => {
    setFilters((f) => ({
      ...f,
      departments: f.departments.includes(id)
        ? f.departments.filter((x) => x !== id)
        : [...f.departments, id],
    }));
  };

  const toggleExp = (id: string) => {
    setFilters((f) => ({
      ...f,
      expenseTypes: f.expenseTypes.includes(id)
        ? f.expenseTypes.filter((x) => x !== id)
        : [...f.expenseTypes, id],
    }));
  };

  const resetFilters = () => {
    setFilters({
      month: defaultMonth,
      departments: [],
      expenseTypes: [],
      dateFrom: '',
      dateTo: '',
    });
    setCurrentPage(1);
  };

  const handleExportCSV = () => {
    const columns = [
      { key: 'date', label: '日期' },
      { key: 'id', label: '单号' },
      { key: 'applicant', label: '申请人' },
      { key: 'department', label: '部门' },
      { key: 'expenseType', label: '费用类型' },
      { key: 'amount', label: '金额' },
      { key: 'status', label: '状态' },
      { key: 'invoiceCount', label: '发票数' },
    ];
    const data = sortedTableData.map((r) => ({
      date: formatDate(r.createdAt),
      id: r.id.toUpperCase(),
      applicant: getUserName(r.applicantId),
      department: getDeptName(r.departmentId),
      expenseType: getExpName(r.expenseTypeId),
      amount: r.totalAmount,
      status: STATUS_LABELS[r.status]?.label || r.status,
      invoiceCount: r.invoices.length,
    }));
    exportToCSV(data, columns, `报销明细_${formatDate(new Date())}`);
  };

  const handleExportExcel = () => {
    handleExportCSV();
  };

  const tableColumns: TableColumn<Reimbursement>[] = [
    {
      key: 'date',
      title: '日期',
      sortable: true,
      render: (row) => <span className="text-sm text-surface-700">{formatDate(row.createdAt)}</span>,
    },
    {
      key: 'id',
      title: '单号',
      render: (row) => (
        <span className="font-mono text-xs text-surface-600">{row.id.toUpperCase()}</span>
      ),
    },
    {
      key: 'applicant',
      title: '申请人',
      render: (row) => (
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-400 to-indigo-500 text-white flex items-center justify-center text-xs font-semibold">
            {getUserName(row.applicantId).charAt(0)}
          </div>
          <span className="font-medium text-surface-800">{getUserName(row.applicantId)}</span>
        </div>
      ),
    },
    {
      key: 'department',
      title: '部门',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-surface-600 text-sm">
          <Building2 className="w-3.5 h-3.5" />
          {getDeptName(row.departmentId)}
        </span>
      ),
    },
    {
      key: 'expenseType',
      title: '费用类型',
      render: (row) => <span className="text-sm text-surface-700">{getExpName(row.expenseTypeId)}</span>,
    },
    {
      key: 'amount',
      title: '金额',
      align: 'right',
      sortable: true,
      render: (row) => (
        <span className="font-bold font-number text-surface-900">
          {formatCurrency(row.totalAmount)}
        </span>
      ),
    },
    {
      key: 'status',
      title: '状态',
      sortable: true,
      render: (row) => {
        const cfg = STATUS_LABELS[row.status];
        return (
          <Badge
            text={cfg?.label || row.status}
            variant={
              row.status === 'paid' || row.status === 'approved'
                ? 'success'
                : row.status === 'rejected'
                ? 'danger'
                : row.status === 'approving' || row.status === 'submitted'
                ? 'warning'
                : 'gray'
            }
          />
        );
      },
    },
    {
      key: 'invoiceCount',
      title: '发票数',
      align: 'center',
      render: (row) => (
        <span className="inline-flex items-center gap-1 text-sm font-medium text-surface-700">
          <FileText className="w-3.5 h-3.5 text-surface-400" />
          {row.invoices.length}
        </span>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-emerald-50/30 p-6">
      <div className="mx-auto max-w-[1600px] space-y-6">
        <header className="rounded-3xl bg-white/80 backdrop-blur-sm border border-gray-100 px-8 py-6 shadow-sm">
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 via-teal-500 to-cyan-500 shadow-lg shadow-emerald-500/20">
                <BarChart3 className="h-7 w-7 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">报表分析</h1>
                <p className="mt-1 text-sm text-gray-500">多维度费用数据分析与可视化</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="md"
                icon={<RefreshCw className="w-4 h-4" />}
                onClick={() => {
                  setRefreshKey((k) => k + 1);
                  setCurrentPage(1);
                }}
              >
                刷新数据
              </Button>
              <div className="relative">
                <Button
                  variant="secondary"
                  size="md"
                  icon={<FileSpreadsheet className="w-4 h-4" />}
                  onClick={handleExportExcel}
                >
                  导出Excel
                </Button>
              </div>
              <Button
                variant="primary"
                size="md"
                icon={<FileDown className="w-4 h-4" />}
                onClick={handleExportCSV}
              >
                导出CSV
              </Button>
            </div>
          </div>

          <div className="mt-6 flex items-center flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-surface-400" />
              <input
                type="month"
                value={filters.month}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, month: e.target.value }));
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
              />
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowDeptDropdown(!showDeptDropdown);
                  setShowExpDropdown(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-surface-200 text-sm bg-white hover:bg-surface-50 transition-colors"
              >
                <Building2 className="w-4 h-4 text-surface-400" />
                <span className={filters.departments.length > 0 ? 'text-primary-600 font-medium' : 'text-surface-700'}>
                  {filters.departments.length > 0 ? `部门 (${filters.departments.length})` : '全部部门'}
                </span>
                <ChevronDown className="w-4 h-4 text-surface-400" />
              </button>
              {showDeptDropdown && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowDeptDropdown(false)} />
                  <div className="absolute left-0 top-full mt-2 z-20 w-64 bg-white rounded-xl shadow-card-hover border border-surface-200 p-2 animate-slide-up">
                    <div className="flex items-center justify-between px-2 py-2 border-b border-surface-100 mb-1">
                      <span className="text-xs font-semibold text-surface-600">选择部门</span>
                      {filters.departments.length > 0 && (
                        <button
                          onClick={() => setFilters((f) => ({ ...f, departments: [] }))}
                          className="text-xs text-primary-600 hover:text-primary-700"
                        >
                          清空
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {departments.map((d) => (
                        <button
                          key={d.id}
                          onClick={() => toggleDept(d.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-50 text-sm text-left transition-colors"
                        >
                          <span
                            className={cn(
                              'w-4 h-4 rounded border flex items-center justify-center',
                              filters.departments.includes(d.id)
                                ? 'bg-primary-500 border-primary-500 text-white'
                                : 'border-surface-300'
                            )}
                          >
                            {filters.departments.includes(d.id) && <Check className="w-3 h-3" />}
                          </span>
                          <span className="text-surface-700">{d.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="relative">
              <button
                onClick={() => {
                  setShowExpDropdown(!showExpDropdown);
                  setShowDeptDropdown(false);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-surface-200 text-sm bg-white hover:bg-surface-50 transition-colors"
              >
                <Layers className="w-4 h-4 text-surface-400" />
                <span className={filters.expenseTypes.length > 0 ? 'text-primary-600 font-medium' : 'text-surface-700'}>
                  {filters.expenseTypes.length > 0 ? `费用类型 (${filters.expenseTypes.length})` : '全部类型'}
                </span>
                <ChevronDown className="w-4 h-4 text-surface-400" />
              </button>
              {showExpDropdown && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setShowExpDropdown(false)} />
                  <div className="absolute left-0 top-full mt-2 z-20 w-64 bg-white rounded-xl shadow-card-hover border border-surface-200 p-2 animate-slide-up">
                    <div className="flex items-center justify-between px-2 py-2 border-b border-surface-100 mb-1">
                      <span className="text-xs font-semibold text-surface-600">选择费用类型</span>
                      {filters.expenseTypes.length > 0 && (
                        <button
                          onClick={() => setFilters((f) => ({ ...f, expenseTypes: [] }))}
                          className="text-xs text-primary-600 hover:text-primary-700"
                        >
                          清空
                        </button>
                      )}
                    </div>
                    <div className="max-h-64 overflow-y-auto">
                      {expenseTypes.map((e) => (
                        <button
                          key={e.id}
                          onClick={() => toggleExp(e.id)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-surface-50 text-sm text-left transition-colors"
                        >
                          <span
                            className={cn(
                              'w-4 h-4 rounded border flex items-center justify-center',
                              filters.expenseTypes.includes(e.id)
                                ? 'bg-primary-500 border-primary-500 text-white'
                                : 'border-surface-300'
                            )}
                          >
                            {filters.expenseTypes.includes(e.id) && <Check className="w-3 h-3" />}
                          </span>
                          <span className="text-surface-700">{e.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-surface-500">日期范围:</span>
              <input
                type="date"
                value={filters.dateFrom}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, dateFrom: e.target.value }));
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
              />
              <span className="text-surface-400">至</span>
              <input
                type="date"
                value={filters.dateTo}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, dateTo: e.target.value }));
                  setCurrentPage(1);
                }}
                className="px-3 py-2 rounded-xl border border-surface-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-primary-400"
              />
            </div>

            <Button variant="ghost" size="sm" onClick={resetFilters}>
              <X className="w-3.5 h-3.5" />
              重置
            </Button>
          </div>
        </header>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <StatCard
            title="本月总额"
            value={formatCurrency(overviewStats.totalAmount)}
            icon={<DollarSign className="w-6 h-6" />}
            colorScheme="primary"
            trend="当前筛选"
          />
          <StatCard
            title="同比"
            value={`${overviewStats.yoy >= 0 ? '+' : ''}${overviewStats.yoy.toFixed(1)}%`}
            icon={overviewStats.yoy >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
            colorScheme={overviewStats.yoy >= 0 ? 'warning' : 'success'}
            trend="较去年同期"
            trendUp={overviewStats.yoy >= 0}
          />
          <StatCard
            title="环比"
            value={`${overviewStats.mom >= 0 ? '+' : ''}${overviewStats.mom.toFixed(1)}%`}
            icon={overviewStats.mom >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
            colorScheme={overviewStats.mom >= 0 ? 'danger' : 'success'}
            trend="较上月"
            trendUp={overviewStats.mom >= 0}
          />
          <StatCard
            title="部门均额"
            value={formatCurrency(overviewStats.deptAvg)}
            icon={<Building2 className="w-6 h-6" />}
            colorScheme="warning"
            trend="平均每部门"
          />
          <StatCard
            title="单笔均额"
            value={formatCurrency(overviewStats.avgPerItem)}
            icon={<FileText className="w-6 h-6" />}
            colorScheme="primary"
            trend="平均每笔"
          />
          <StatCard
            title="报销笔数"
            value={overviewStats.count}
            icon={<Users className="w-6 h-6" />}
            colorScheme="success"
            trend="总单据数"
            suffix="笔"
          />
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <BarChart
              labels={deptBarData.labels.length ? deptBarData.labels : ['暂无数据']}
              datasets={
                deptBarData.labels.length
                  ? deptBarData.datasets
                  : [{ label: '费用金额', data: [0] }]
              }
              title="部门费用对比"
              height={320}
            />
          </div>
          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <PieChart data={expPieData} title="费用类型分布" height={320} />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <LineChart
              labels={trendLineData.labels}
              datasets={trendLineData.datasets}
              title="月度费用趋势（最近12个月）"
              height={320}
            />
          </div>
          <div className="rounded-3xl bg-white border border-gray-100 p-6 shadow-sm">
            <BarChart
              labels={deptStackData.labels}
              datasets={deptStackData.datasets}
              title="各部门月度对比（最近6个月）"
              height={320}
            />
          </div>
        </section>

        <section className="rounded-3xl bg-white border border-gray-100 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-surface-100 flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-semibold text-gray-900">数据明细</h2>
              <Badge text={`共 ${sortedTableData.length} 条`} variant="primary" />
            </div>
            <div className="flex items-center gap-2 text-sm text-surface-500">
              <ArrowUpDown className="w-4 h-4" />
              点击列标题可排序
            </div>
          </div>

          {sortedTableData.length === 0 ? (
            <EmptyState
              variant="search"
              title="暂无符合条件的数据"
              description="尝试调整筛选条件查看更多结果"
            />
          ) : (
            <>
              <div className="relative overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-surface-50 border-b border-surface-200 sticky top-0 z-10">
                    <tr>
                      {tableColumns.map((col) => (
                        <th
                          key={col.key}
                          onClick={() => {
                            if (col.key === 'date' || col.key === 'amount' || col.key === 'status') {
                              handleSort(col.key as SortKey);
                            }
                          }}
                          className={cn(
                            'px-4 py-3 font-semibold text-surface-700 whitespace-nowrap',
                            col.align === 'center' && 'text-center',
                            col.align === 'right' && 'text-right',
                            col.sortable && 'cursor-pointer select-none hover:bg-surface-100 transition-colors'
                          )}
                          style={{ width: col.width }}
                        >
                          <div
                            className={cn(
                              'inline-flex items-center gap-1',
                              col.align === 'center' && 'justify-center w-full',
                              col.align === 'right' && 'justify-end w-full'
                            )}
                          >
                            {col.title}
                            {col.sortable && (
                              <span className="text-surface-400">
                                {sortKey === col.key && sortDir === 'asc' && (
                                  <ChevronUp className="w-4 h-4 text-primary-500" />
                                )}
                                {sortKey === col.key && sortDir === 'desc' && (
                                  <ChevronDown className="w-4 h-4 text-primary-500" />
                                )}
                                {sortKey !== col.key && (
                                  <ArrowUpDown className="w-3.5 h-3.5 opacity-40" />
                                )}
                              </span>
                            )}
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-100">
                    {pagedData.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={cn(
                          'transition-colors',
                          idx % 2 === 0 ? 'bg-white' : 'bg-surface-50/50',
                          'hover:bg-primary-50/40'
                        )}
                      >
                        {tableColumns.map((col) => (
                          <td
                            key={col.key}
                            style={{ width: col.width }}
                            className={cn(
                              'px-4 py-3 text-surface-700',
                              col.align === 'center' && 'text-center',
                              col.align === 'right' && 'text-right'
                            )}
                          >
                            {col.render
                              ? col.render(row, idx)
                              : String((row as unknown as Record<string, unknown>)[col.key] ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex items-center justify-between px-6 py-4 border-t border-surface-100 bg-surface-50/50 flex-wrap gap-4">
                <div className="text-sm text-surface-500">
                  显示 <span className="font-semibold text-surface-700">{(currentPage - 1) * PAGE_SIZE + 1}</span> -{' '}
                  <span className="font-semibold text-surface-700">
                    {Math.min(currentPage * PAGE_SIZE, sortedTableData.length)}
                  </span>{' '}
                  条，共 <span className="font-semibold text-surface-700">{sortedTableData.length}</span> 条
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className={cn(
                      'inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors',
                      currentPage === 1
                        ? 'border-surface-100 text-surface-300 cursor-not-allowed'
                        : 'border-surface-200 text-surface-600 hover:bg-surface-100 hover:border-surface-300'
                    )}
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 7) {
                      pageNum = i + 1;
                    } else if (currentPage <= 4) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 3) {
                      pageNum = totalPages - 6 + i;
                    } else {
                      pageNum = currentPage - 3 + i;
                    }
                    return (
                      <button
                        key={pageNum}
                        onClick={() => setCurrentPage(pageNum)}
                        className={cn(
                          'inline-flex items-center justify-center w-9 h-9 rounded-lg border text-sm font-medium transition-all',
                          currentPage === pageNum
                            ? 'bg-primary-500 border-primary-500 text-white shadow-md shadow-primary-500/20'
                            : 'border-surface-200 text-surface-600 hover:bg-surface-100 hover:border-surface-300'
                        )}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  <button
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className={cn(
                      'inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors',
                      currentPage === totalPages
                        ? 'border-surface-100 text-surface-300 cursor-not-allowed'
                        : 'border-surface-200 text-surface-600 hover:bg-surface-100 hover:border-surface-300'
                    )}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
