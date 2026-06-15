import { useState, useMemo } from 'react';
import { ChevronUp, ChevronDown, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface TableColumn<T> {
  key: string;
  title: string;
  render?: (row: T, index: number) => React.ReactNode;
  width?: string | number;
  sortable?: boolean;
  align?: 'left' | 'center' | 'right';
}

export interface RowAction<T> {
  label: string;
  onClick: (row: T) => void;
  variant?: 'default' | 'danger' | 'primary';
}

interface DataTableProps<T> {
  columns: TableColumn<T>[];
  data: T[];
  rowActions?: (row: T) => RowAction<T>[];
  onRowClick?: (row: T) => void;
  className?: string;
  rowKey?: (row: T, index: number) => string | number;
}

type SortDirection = 'asc' | 'desc' | null;

export default function DataTable<T>({
  columns,
  data,
  rowActions,
  onRowClick,
  className,
  rowKey,
}: DataTableProps<T>) {
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>(null);
  const [openMenuIndex, setOpenMenuIndex] = useState<number | null>(null);

  const sortedData = useMemo(() => {
    if (!sortKey || !sortDir) return data;

    return [...data].sort((a, b) => {
      const aVal = (a as Record<string, unknown>)[sortKey];
      const bVal = (b as Record<string, unknown>)[sortKey];

      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return sortDir === 'asc' ? -1 : 1;
      if (bVal == null) return sortDir === 'asc' ? 1 : -1;

      let comparison = 0;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal;
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }
      return sortDir === 'asc' ? comparison : -comparison;
    });
  }, [data, sortKey, sortDir]);

  const handleSort = (col: TableColumn<T>) => {
    if (!col.sortable) return;

    if (sortKey !== col.key) {
      setSortKey(col.key);
      setSortDir('asc');
    } else if (sortDir === 'asc') {
      setSortDir('desc');
    } else if (sortDir === 'desc') {
      setSortKey(null);
      setSortDir(null);
    } else {
      setSortDir('asc');
    }
  };

  const getRowKey = (row: T, index: number): string | number => {
    if (rowKey) return rowKey(row, index);
    const id = (row as { id?: string | number }).id;
    return id ?? index;
  };

  return (
    <div className={cn('relative w-full overflow-hidden rounded-xl border border-surface-200 bg-white', className)}>
      <div className="relative overflow-x-auto max-h-[500px]">
        <table className="w-full text-sm">
          <thead className="sticky top-0 z-10 bg-surface-50 border-b border-surface-200">
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  style={{ width: col.width }}
                  onClick={() => handleSort(col)}
                  className={cn(
                    'px-4 py-3 font-semibold text-surface-700 whitespace-nowrap',
                    col.align === 'center' && 'text-center',
                    col.align === 'right' && 'text-right',
                    col.sortable && 'cursor-pointer select-none hover:bg-surface-100 transition-colors'
                  )}
                >
                  <div className={cn(
                    'inline-flex items-center gap-1',
                    col.align === 'center' && 'justify-center w-full',
                    col.align === 'right' && 'justify-end w-full'
                  )}>
                    {col.title}
                    {col.sortable && (
                      <span className="text-surface-400">
                        {sortKey === col.key && sortDir === 'asc' && <ChevronUp className="w-4 h-4 text-primary-500" />}
                        {sortKey === col.key && sortDir === 'desc' && <ChevronDown className="w-4 h-4 text-primary-500" />}
                        {sortKey !== col.key && (
                          <span className="flex flex-col -space-y-1">
                            <ChevronUp className="w-3 h-3 opacity-40" />
                            <ChevronDown className="w-3 h-3 opacity-40" />
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                </th>
              ))}
              {rowActions && (
                <th className="px-4 py-3 font-semibold text-surface-700 text-right w-20">
                  操作
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-surface-100">
            {sortedData.map((row, rowIndex) => (
              <tr
                key={getRowKey(row, rowIndex)}
                onClick={() => onRowClick?.(row)}
                className={cn(
                  'transition-colors',
                  rowIndex % 2 === 0 ? 'bg-white' : 'bg-surface-50/50',
                  onRowClick && 'cursor-pointer hover:bg-primary-50/50',
                  !onRowClick && 'hover:bg-surface-100/60'
                )}
              >
                {columns.map((col) => (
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
                      ? col.render(row, rowIndex)
                      : String((row as Record<string, unknown>)[col.key] ?? '')}
                  </td>
                ))}
                {rowActions && (
                  <td className="px-4 py-3 text-right relative">
                    <div className="relative inline-block">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuIndex(openMenuIndex === rowIndex ? null : rowIndex);
                        }}
                        className="p-1.5 rounded-lg hover:bg-surface-100 text-surface-500 hover:text-surface-700 transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>

                      {openMenuIndex === rowIndex && (
                        <>
                          <div
                            className="fixed inset-0 z-10"
                            onClick={() => setOpenMenuIndex(null)}
                          />
                          <div className="absolute right-0 top-full mt-1 z-20 min-w-[120px] bg-white rounded-lg shadow-card-hover border border-surface-200 py-1 animate-slide-up">
                            {rowActions(row).map((action, actionIdx) => (
                              <button
                                key={actionIdx}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  action.onClick(row);
                                  setOpenMenuIndex(null);
                                }}
                                className={cn(
                                  'w-full px-4 py-2 text-left text-sm transition-colors',
                                  action.variant === 'danger'
                                    ? 'text-danger-600 hover:bg-danger-50'
                                    : action.variant === 'primary'
                                    ? 'text-primary-600 hover:bg-primary-50'
                                    : 'text-surface-700 hover:bg-surface-50'
                                )}
                              >
                                {action.label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {sortedData.length === 0 && (
        <div className="py-16 text-center text-surface-500">
          暂无数据
        </div>
      )}
    </div>
  );
}
