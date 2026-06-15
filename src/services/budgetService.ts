import { Budget, Department, Reimbursement } from '@/types';
import { formatCurrency } from '@/utils/formatters';

export function calculateDepartmentUsage(
  departmentId: string,
  year: number,
  month: number,
  reimbursements: Reimbursement[]
): { approved: number; paid: number; total: number } {
  const departmentReimbs = reimbursements.filter((r) => {
    if (r.departmentId !== departmentId) return false;

    const submittedAt = r.submittedAt || r.createdAt;
    const date = new Date(submittedAt);
    if (date.getFullYear() !== year) return false;
    if (date.getMonth() + 1 !== month) return false;

    return true;
  });

  let approved = 0;
  let paid = 0;

  departmentReimbs.forEach((r) => {
    if (r.status === 'approved' || r.status === 'paid') {
      approved += r.totalAmount;
    }
    if (r.status === 'paid') {
      paid += r.totalAmount;
    }
    if (r.status === 'approving') {
      approved += r.totalAmount * 0.5;
    }
  });

  return {
    approved: Math.round(approved * 100) / 100,
    paid: Math.round(paid * 100) / 100,
    total: Math.round((approved + paid) * 100) / 100,
  };
}

export interface BudgetWarningItem {
  budget: Budget;
  department?: Department;
  usagePercent: number;
  severity: 'normal' | 'warning' | 'danger';
  remaining: number;
}

export function getBudgetWarningDepartments(
  budgets: Budget[],
  departments: Department[] = []
): BudgetWarningItem[] {
  const warningList: BudgetWarningItem[] = [];

  budgets.forEach((budget) => {
    const usagePercent =
      budget.amount > 0 ? Math.round((budget.used / budget.amount) * 1000) / 10 : 0;
    const threshold = budget.threshold || 80;
    const remaining = Math.max(0, budget.amount - budget.used);

    let severity: 'normal' | 'warning' | 'danger' = 'normal';
    if (usagePercent >= 100) {
      severity = 'danger';
    } else if (usagePercent >= threshold) {
      severity = 'warning';
    }

    if (usagePercent >= threshold) {
      warningList.push({
        budget,
        department: departments.find((d) => d.id === budget.departmentId),
        usagePercent,
        severity,
        remaining,
      });
    }
  });

  return warningList.sort((a, b) => b.usagePercent - a.usagePercent);
}

export interface ForecastResult {
  budget: Budget;
  department?: Department;
  currentUsage: number;
  dailyAverage: number;
  forecastUsage: number;
  forecastPercent: number;
  remainingDays: number;
  status: 'safe' | 'warning' | 'overshoot';
}

export function forecastBudget(
  budgets: Budget[],
  monthDaysPassed: number,
  departments: Department[] = []
): ForecastResult[] {
  const totalDaysInMonth = new Date(
    new Date().getFullYear(),
    new Date().getMonth() + 1,
    0
  ).getDate();

  const safeDaysPassed = Math.max(1, Math.min(monthDaysPassed, totalDaysInMonth));
  const remainingDays = Math.max(0, totalDaysInMonth - safeDaysPassed);

  return budgets.map((budget) => {
    const currentUsage = budget.used;
    const dailyAverage = currentUsage / safeDaysPassed;
    const forecastUsage = Math.round(dailyAverage * totalDaysInMonth * 100) / 100;
    const forecastPercent =
      budget.amount > 0 ? Math.round((forecastUsage / budget.amount) * 1000) / 10 : 0;

    let status: 'safe' | 'warning' | 'overshoot' = 'safe';
    const threshold = budget.threshold || 80;
    if (forecastPercent >= 100) {
      status = 'overshoot';
    } else if (forecastPercent >= threshold) {
      status = 'warning';
    }

    return {
      budget,
      department: departments.find((d) => d.id === budget.departmentId),
      currentUsage,
      dailyAverage: Math.round(dailyAverage * 100) / 100,
      forecastUsage,
      forecastPercent,
      remainingDays,
      status,
    };
  });
}

export interface ComparisonDataItem {
  departmentId: string;
  departmentName: string;
  budgetAmount: number;
  usedAmount: number;
  usagePercent: number;
  remaining: number;
  monthlyBudget: number;
}

export function getBudgetComparisonData(
  departments: Department[],
  budgets: Budget[]
): ComparisonDataItem[] {
  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;

  return departments.map((dept) => {
    const budget = budgets.find(
      (b) =>
        b.departmentId === dept.id &&
        b.year === currentYear &&
        b.month === currentMonth
    );

    const budgetAmount = budget?.amount ?? dept.monthlyBudget;
    const usedAmount = budget?.used ?? 0;
    const usagePercent =
      budgetAmount > 0 ? Math.round((usedAmount / budgetAmount) * 1000) / 10 : 0;
    const remaining = Math.max(0, budgetAmount - usedAmount);

    return {
      departmentId: dept.id,
      departmentName: dept.name,
      budgetAmount,
      usedAmount,
      usagePercent,
      remaining,
      monthlyBudget: dept.monthlyBudget,
    };
  });
}

export function getBudgetStatusText(
  usagePercent: number,
  threshold: number = 80
): string {
  if (usagePercent >= 100) return '已超支';
  if (usagePercent >= threshold) return '接近阈值';
  if (usagePercent >= threshold * 0.8) return '正常偏高';
  return '正常';
}

export function getBudgetStatusColor(
  usagePercent: number,
  threshold: number = 80
): string {
  if (usagePercent >= 100) return '#ef4444';
  if (usagePercent >= threshold) return '#f59e0b';
  if (usagePercent >= threshold * 0.8) return '#3b82f6';
  return '#22c55e';
}
