import { Invoice, ExpenseType, VerifyResult } from '@/types';
import { useDataStore } from '@/store';

const INVOICE_NUMBER_REGEX = /^\d{8,20}$/;

export function verifyInvoiceNumber(invoiceNumber: string): { valid: boolean; msg: string } {
  if (!invoiceNumber || invoiceNumber.trim().length === 0) {
    return { valid: false, msg: '发票号码不能为空' };
  }

  if (!INVOICE_NUMBER_REGEX.test(invoiceNumber.trim())) {
    return { valid: false, msg: '发票号码格式错误，应为8-20位数字' };
  }

  return { valid: true, msg: '发票号码格式正确' };
}

export function checkDuplicate(
  invoiceNumber: string,
  allInvoices: Invoice[]
): { duplicate: boolean; existingInvoice?: Invoice } {
  const existing = allInvoices.find((inv) => inv.invoiceNumber === invoiceNumber.trim());
  return {
    duplicate: !!existing,
    existingInvoice: existing,
  };
}

export function verifyAuthenticity(invoiceNumber: string): { authentic: boolean; msg: string } {
  if (!invoiceNumber || invoiceNumber.length < 1) {
    return { authentic: false, msg: '发票号码无效' };
  }

  const trimmed = invoiceNumber.trim();
  const lastDigit = parseInt(trimmed.slice(-1), 10);

  if (isNaN(lastDigit)) {
    return { authentic: false, msg: '发票号码末位无效' };
  }

  const isEven = lastDigit % 2 === 0;

  return {
    authentic: isEven,
    msg: isEven ? '发票真伪校验通过（模拟）' : '发票真伪校验未通过，请核实发票来源（模拟）',
  };
}

export function verifyTaxRate(
  expenseTypeId: string,
  taxRate: number
): { valid: boolean; msg: string; matched: boolean } {
  const expenseTypes: ExpenseType[] = useDataStore.getState().expenseTypes;
  const expenseType = expenseTypes.find((et) => et.id === expenseTypeId);

  if (!expenseType) {
    return { valid: false, msg: `未找到费用类型ID: ${expenseTypeId}`, matched: false };
  }

  const defaultRate = expenseType.defaultTaxRate;
  const tolerance = 0.01;
  const diff = Math.abs(taxRate - defaultRate);
  const matched = diff <= tolerance;

  const percentStr = (rate: number) => `${(rate * 100).toFixed(1)}%`;

  if (taxRate < 0 || taxRate > 0.25) {
    return {
      valid: false,
      msg: `税率异常：${percentStr(taxRate)}，请核实`,
      matched: false,
    };
  }

  return {
    valid: true,
    matched,
    msg: matched
      ? `税率匹配：${percentStr(taxRate)} 在 ${percentStr(defaultRate)} ±1% 范围内`
      : `税率偏离：当前${percentStr(taxRate)}，费用类型「${expenseType.name}」默认税率${percentStr(defaultRate)}，偏差${(diff * 100).toFixed(1)}%`,
  };
}

interface InvoiceDataInput {
  invoiceNumber: string;
  invoiceCode?: string;
  amount: number;
  taxRate: number;
  taxAmount?: number;
  vendor?: string;
  invoiceDate?: string;
}

export interface FullVerifyResult extends VerifyResult {
  isVerified: boolean;
  isDuplicate: boolean;
  verifyStatus: 'pending' | 'verified' | 'failed';
}

export function verifyInvoiceFull(
  invoiceData: InvoiceDataInput,
  expenseTypeId: string,
  allInvoices: Invoice[]
): FullVerifyResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  const numberResult = verifyInvoiceNumber(invoiceData.invoiceNumber);
  if (!numberResult.valid) {
    errors.push(numberResult.msg);
  }

  let isDuplicate = false;
  if (numberResult.valid) {
    const dupResult = checkDuplicate(invoiceData.invoiceNumber.trim(), allInvoices);
    if (dupResult.duplicate) {
      isDuplicate = true;
      errors.push(
        `发票重复：该发票号码已存在于系统中（发票ID: ${dupResult.existingInvoice?.id}）`
      );
    }
  }

  let isVerified = false;
  if (numberResult.valid && !isDuplicate) {
    const authResult = verifyAuthenticity(invoiceData.invoiceNumber);
    if (!authResult.authentic) {
      errors.push(authResult.msg);
    } else {
      isVerified = true;
    }
  }

  const taxResult = verifyTaxRate(expenseTypeId, invoiceData.taxRate);
  if (!taxResult.valid) {
    errors.push(taxResult.msg);
  } else if (!taxResult.matched) {
    warnings.push(taxResult.msg);
  }

  if (invoiceData.amount !== undefined) {
    if (invoiceData.amount <= 0) {
      errors.push('发票金额必须大于0');
    }

    if (invoiceData.taxAmount !== undefined) {
      const expectedTax = Math.round(invoiceData.amount * invoiceData.taxRate * 100) / 100;
      if (Math.abs(invoiceData.taxAmount - expectedTax) > 0.5) {
        warnings.push(
          `税额计算存在偏差：期望税额约￥${expectedTax.toFixed(2)}，实际税额￥${invoiceData.taxAmount.toFixed(2)}`
        );
      }
    }
  }

  if (invoiceData.invoiceDate) {
    try {
      const invDate = new Date(invoiceData.invoiceDate);
      const now = new Date();
      const oneYearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

      if (invDate > now) {
        errors.push('发票开具日期晚于当前日期，发票无效');
      } else if (invDate < oneYearAgo) {
        warnings.push('发票开具日期超过1年，请注意核实是否在报销有效期内');
      }
    } catch {
      warnings.push('发票日期格式异常，建议核实');
    }
  }

  if (!invoiceData.vendor || invoiceData.vendor.trim().length === 0) {
    warnings.push('销售方名称为空，建议补充完整信息');
  }

  if (!invoiceData.invoiceCode || invoiceData.invoiceCode.trim().length === 0) {
    warnings.push('发票代码为空，建议补充');
  }

  const passed = errors.length === 0;
  const verifyStatus: 'pending' | 'verified' | 'failed' = passed
    ? isVerified
      ? 'verified'
      : 'pending'
    : 'failed';

  return {
    passed,
    errors,
    warnings,
    isVerified,
    isDuplicate,
    verifyStatus,
  };
}
