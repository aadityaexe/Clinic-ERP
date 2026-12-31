import { format, isBefore, parseISO } from 'date-fns';
import type {
  FollowUp,
  Invoice,
  MedicationSchedule,
  NotificationItem,
  UserAccount,
} from '@/types/domain';
import { estimateRefill } from '@/utils/medicationMath';
import { roundMoney } from '@/utils/invoiceMath';

/**
 * Shared notification visibility selector (F05).
 * Rule: if recipientUserId is specified, require exact user ID match.
 * Otherwise match broadcast ('all') or exact role.
 */
export function isNotificationVisibleToUser(
  notification: NotificationItem,
  user: UserAccount | null | undefined
): boolean {
  if (!user) return false;
  if (notification.recipientUserId) {
    return notification.recipientUserId === user.id;
  }
  return notification.recipientRole === 'all' || notification.recipientRole === user.role;
}

export function isNotificationReadByUser(
  notification: NotificationItem,
  userId: string | undefined
): boolean {
  if (!userId) return true;
  if (notification.readByUserIds) {
    return notification.readByUserIds.includes(userId);
  }
  return notification.read;
}

export function selectVisibleNotifications(
  notifications: NotificationItem[],
  user: UserAccount | null | undefined
): NotificationItem[] {
  return notifications.filter((n) => isNotificationVisibleToUser(n, user));
}

export function selectUnreadNotificationCount(
  notifications: NotificationItem[],
  user: UserAccount | null | undefined
): number {
  if (!user) return 0;
  return notifications.filter(
    (n) => isNotificationVisibleToUser(n, user) && !isNotificationReadByUser(n, user.id)
  ).length;
}

/**
 * Derives refill review schedules strictly from estimated days of supply (F13),
 * never raw unit counts <= 3.
 */
export function selectRefillReviewSchedules(
  schedules: MedicationSchedule[],
  referenceDateIso?: string
): MedicationSchedule[] {
  return schedules.filter((m) => {
    if (m.refillReviewed) return false;
    const est = estimateRefill({
      pattern: m.pattern,
      doseUnitsPerIntake: m.doseUnitsPerIntake,
      actualRemainingUnits: m.actualRemainingUnits,
      startDateIso: m.startDate,
      durationDays: m.durationDays,
      referenceDateIso,
    });
    return est.needsRefillReview;
  });
}

/**
 * Derives dynamic follow-up status aging based on clinic date (F23).
 */
export function getDerivedFollowUpStatus(
  fu: FollowUp,
  referenceDateYmd?: string
): FollowUp['status'] {
  if (
    fu.status === 'Completed' ||
    fu.status === 'Requested' ||
    fu.status === 'Accepted' ||
    fu.status === 'Declined'
  ) {
    return fu.status;
  }
  const today = referenceDateYmd ?? format(new Date(), 'yyyy-MM-dd');
  if (fu.dueDate === today) return 'Due Today';
  try {
    if (isBefore(parseISO(fu.dueDate), parseISO(today))) return 'Overdue';
  } catch {
    return fu.status;
  }
  return fu.status === 'Scheduled' ? 'Scheduled' : 'Upcoming';
}

export interface DailyCollectionRow {
  date: string;
  label: string;
  grossCollected: number;
  refunded: number;
  netCollected: number;
  paymentCount: number;
  upi: number;
  cash: number;
  card: number;
}

/**
 * Aggregates real recorded payments and refunds by calendar day (YYYY-MM-DD).
 */
export function buildDailyCollectionSeries(invoices: Invoice[]): DailyCollectionRow[] {
  const map = new Map<string, DailyCollectionRow>();

  const ensureDay = (dateYmd: string): DailyCollectionRow => {
    const existing = map.get(dateYmd);
    if (existing) return existing;
    let label = dateYmd;
    try {
      label = format(parseISO(dateYmd), 'dd MMM');
    } catch {
      label = dateYmd;
    }
    const row: DailyCollectionRow = {
      date: dateYmd,
      label,
      grossCollected: 0,
      refunded: 0,
      netCollected: 0,
      paymentCount: 0,
      upi: 0,
      cash: 0,
      card: 0,
    };
    map.set(dateYmd, row);
    return row;
  };

  for (const inv of invoices) {
    for (const p of inv.payments) {
      const dateYmd = (p.paidAt || inv.issuedAt).slice(0, 10);
      const row = ensureDay(dateYmd);
      row.grossCollected = roundMoney(row.grossCollected + p.amount);
      row.paymentCount += 1;
      if (p.method === 'UPI') row.upi = roundMoney(row.upi + p.amount);
      if (p.method === 'Cash') row.cash = roundMoney(row.cash + p.amount);
      if (p.method === 'Card') row.card = roundMoney(row.card + p.amount);
    }
    for (const r of inv.refunds ?? []) {
      const dateYmd = r.refundedAt.slice(0, 10);
      const row = ensureDay(dateYmd);
      row.refunded = roundMoney(row.refunded + r.amount);
    }
  }

  return Array.from(map.values())
    .map((row) => ({
      ...row,
      netCollected: roundMoney(row.grossCollected - row.refunded),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
