import { format, isBefore, parseISO } from 'date-fns';
import type {
  FollowUp,
  InventoryItem,
  MedicationSchedule,
  NotificationItem,
  UserAccount,
} from '@/types/domain';
import { estimateRefill } from '@/utils/medicationMath';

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
 * Inventory helpers separating usable (non-expired, non-quarantined) vs expired stock (F07/F21).
 */
export function isBatchExpired(expiryDateYmd: string, referenceDateYmd?: string): boolean {
  const today = referenceDateYmd ?? format(new Date(), 'yyyy-MM-dd');
  return expiryDateYmd < today;
}

export function getUsableStockQuantity(item: InventoryItem, referenceDateYmd?: string): number {
  return item.batches
    .filter((b) => !b.quarantined && !isBatchExpired(b.expiryDate, referenceDateYmd))
    .reduce((sum, b) => sum + b.quantity, 0);
}

export function getExpiredStockQuantity(item: InventoryItem, referenceDateYmd?: string): number {
  return item.batches
    .filter((b) => isBatchExpired(b.expiryDate, referenceDateYmd))
    .reduce((sum, b) => sum + b.quantity, 0);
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
