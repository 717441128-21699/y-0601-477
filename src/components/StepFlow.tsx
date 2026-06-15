import {
  FileEdit,
  Send,
  UserCheck,
  Calculator,
  ShieldCheck,
  Banknote,
} from 'lucide-react';
import type { ReimbursementStatus } from '@/types';
import { cn } from '@/lib/utils';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

interface Step {
  key: string;
  label: string;
  icon: typeof FileEdit;
}

const STEPS: Step[] = [
  { key: 'draft', label: '草稿', icon: FileEdit },
  { key: 'submitted', label: '已提交', icon: Send },
  { key: 'approving1', label: '主管审批', icon: UserCheck },
  { key: 'approving2', label: '财务审批', icon: Calculator },
  { key: 'approved', label: '已批准', icon: ShieldCheck },
  { key: 'paid', label: '已支付', icon: Banknote },
];

function getStepIndex(status: ReimbursementStatus, approvalLevel: number): number {
  switch (status) {
    case 'draft':
      return 0;
    case 'submitted':
      return 1;
    case 'approving':
      return approvalLevel >= 2 ? 3 : 2;
    case 'approved':
      return 4;
    case 'paid':
      return 5;
    case 'rejected':
      return -1;
    default:
      return 0;
  }
}

interface StepFlowItemProps {
  id: string;
  title: string;
  status: ReimbursementStatus;
  approvalLevel: number;
  amount: number;
  timestamp: string;
  isRejected?: boolean;
  rejectionReason?: string;
}

interface StepFlowProps {
  items: StepFlowItemProps[];
  title?: string;
}

export default function StepFlow({
  items,
  title = '我的报销进度',
}: StepFlowProps) {
  return (
    <div className="h-full flex flex-col">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        <span className="text-xs font-medium text-gray-400">
          最近 {items.length} 条
        </span>
      </div>

      <div className="flex-1 overflow-x-auto overflow-y-hidden pb-2">
        {items.length === 0 ? (
          <div className="flex h-full items-center justify-center py-16 text-center">
            <div>
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-gray-50">
                <FileEdit className="h-6 w-6 text-gray-300" />
              </div>
              <p className="text-sm text-gray-400">暂无报销记录</p>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5 min-w-0">
            {items.map((item) => {
              const currentStep = getStepIndex(item.status, item.approvalLevel);
              const isRejected = item.status === 'rejected';

              return (
                <div
                  key={item.id}
                  className={cn(
                    'rounded-2xl border bg-white p-4 transition-all duration-200',
                    isRejected
                      ? 'border-red-100 bg-red-50/30'
                      : 'border-gray-100 hover:border-gray-200 hover:shadow-sm'
                  )}
                >
                  <div className="mb-4 flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-sm font-semibold text-gray-900 truncate">
                          {item.title}
                        </h4>
                        {isRejected && (
                          <span className="inline-flex items-center rounded-md bg-red-100 px-2 py-0.5 text-[11px] font-medium text-red-700">
                            已驳回
                          </span>
                        )}
                      </div>
                      {isRejected && item.rejectionReason && (
                        <p className="mt-1 text-xs text-red-500 line-clamp-1">
                          原因：{item.rejectionReason}
                        </p>
                      )}
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-bold text-gray-900">
                        {formatCurrency(item.amount)}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {formatDateTime(item.timestamp)}
                      </p>
                    </div>
                  </div>

                  <div className="relative">
                    <div className="absolute left-4 right-4 top-4 h-0.5 bg-gray-100" />

                    <div className="relative flex justify-between">
                      {STEPS.map((step, idx) => {
                        const Icon = step.icon;
                        const isCompleted = currentStep >= 0 && idx < currentStep;
                        const isCurrent = currentStep >= 0 && idx === currentStep;
                        const isPastRejection = isRejected && idx <= currentStep;

                        let stateClass = 'bg-gray-100 text-gray-400 ring-gray-100';
                        if (isCompleted || isPastRejection) {
                          stateClass = isRejected
                            ? 'bg-red-100 text-red-500 ring-red-100'
                            : 'bg-emerald-500 text-white ring-emerald-100';
                        } else if (isCurrent) {
                          stateClass = 'bg-blue-500 text-white ring-blue-100 ring-4 animate-[pulse-ring_2s_ease-in-out_infinite]';
                        }

                        return (
                          <div
                            key={step.key}
                            className="flex flex-col items-center"
                            style={{ width: `${100 / STEPS.length}%` }}
                          >
                            <div
                              className={cn(
                                'relative z-10 flex h-8 w-8 items-center justify-center rounded-full ring-4 transition-all duration-300',
                                stateClass
                              )}
                            >
                              <Icon className="h-4 w-4" strokeWidth={2.2} />
                            </div>
                            <span
                              className={cn(
                                'mt-2 text-[11px] font-medium text-center whitespace-nowrap',
                                isCompleted || isCurrent
                                  ? 'text-gray-700'
                                  : 'text-gray-400'
                              )}
                              style={{ maxWidth: 60 }}
                            >
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="absolute left-4 top-4 h-0.5 bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-500 ease-out"
                      style={{
                        width:
                          currentStep > 0
                            ? `${(currentStep / (STEPS.length - 1)) * 100}%`
                            : '0%',
                        opacity: isRejected ? 0.3 : 1,
                        background: isRejected
                          ? 'linear-gradient(to right, #fecaca, #fca5a5)'
                          : undefined,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export type { StepFlowItemProps };
