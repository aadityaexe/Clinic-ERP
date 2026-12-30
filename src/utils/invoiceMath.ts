import type { Invoice, InvoiceItem } from '@/types/domain';

export function roundMoney(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export interface InvoiceTotals {
  subtotal: number;
  discount: number;
  taxableAmount: number;
  taxAmount: number;
  totalAmount: number;
}

/**
 * Centralized invoice total calculator (minor-unit rounded to 2 decimals).
 * Policy: subtotal -> subtract clamped discount -> apply taxPercent on taxable amount.
 */
export function calculateInvoiceTotals(
  items: Pick<InvoiceItem, 'quantity' | 'unitPrice'>[],
  discount = 0,
  taxPercent = 0
): InvoiceTotals {
  const subtotal = roundMoney(
    items.reduce((sum, it) => sum + Math.max(0, it.quantity) * Math.max(0, it.unitPrice), 0)
  );
  const safeDiscount = roundMoney(Math.min(Math.max(0, discount), subtotal));
  const taxableAmount = roundMoney(Math.max(0, subtotal - safeDiscount));
  const safeTaxPct = Math.max(0, Math.min(100, taxPercent));
  const taxAmount = roundMoney((taxableAmount * safeTaxPct) / 100);
  const totalAmount = roundMoney(taxableAmount + taxAmount);

  return {
    subtotal,
    discount: safeDiscount,
    taxableAmount,
    taxAmount,
    totalAmount,
  };
}

export interface InvoiceLedgerSummary {
  grossPaid: number;
  totalRefunded: number;
  netCollected: number;
  refundableAmount: number;
  balanceDue: number;
  derivedStatus: Invoice['status'];
}

/**
 * Single source of truth for invoice balance & status reconciliation.
 * - Refunds reduce netCollected (paid - refunded), never double-subtracted against balanceDue.
 * - Refundable amount is strictly bounded by netCollected.
 */
export function getInvoiceLedgerSummary(invoice: Invoice): InvoiceLedgerSummary {
  const grossPaid = roundMoney(invoice.payments.reduce((sum, p) => sum + p.amount, 0));
  const totalRefunded = invoice.refunds
    ? roundMoney(invoice.refunds.reduce((sum, r) => sum + r.amount, 0))
    : roundMoney(invoice.refundedAmount ?? 0);
  const netCollected = roundMoney(Math.max(0, grossPaid - totalRefunded));
  const refundableAmount = netCollected;

  const balanceDue =
    totalRefunded >= grossPaid && grossPaid > 0
      ? roundMoney(invoice.totalAmount)
      : roundMoney(Math.max(0, invoice.totalAmount - netCollected));

  let derivedStatus: Invoice['status'] = 'Pending';
  if (grossPaid > 0 && totalRefunded >= grossPaid) {
    derivedStatus = 'Refunded';
  } else if (netCollected >= invoice.totalAmount && invoice.totalAmount > 0) {
    derivedStatus = 'Paid';
  } else if (netCollected > 0) {
    derivedStatus = 'Partial';
  }

  return {
    grossPaid,
    totalRefunded,
    netCollected,
    refundableAmount,
    balanceDue,
    derivedStatus,
  };
}
