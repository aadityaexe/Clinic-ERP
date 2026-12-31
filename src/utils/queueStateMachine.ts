import type { QueueEntry, QueuePriority, QueueStatus, UserRole } from '@/types/domain';

/**
 * Centralized Queue & Token State Machine and Business Rules.
 *
 * NOTE: In this frontend-only build, token generation and transition checks
 * run synchronously in Redux state (demo-safe). Production multi-device
 * deployments MUST enforce token uniqueness and state transitions
 * transactionally on a backend database.
 */

export const ALL_QUEUE_STATUSES: QueueStatus[] = [
  'Waiting',
  'Called',
  'In Consultation',
  'Completed',
  'Skipped',
  'No Show',
  'Cancelled',
];

export const ACTIVE_QUEUE_STATUSES: ReadonlySet<QueueStatus> = new Set([
  'Waiting',
  'Called',
  'In Consultation',
  'Skipped',
]);

export const TERMINAL_QUEUE_STATUSES: ReadonlySet<QueueStatus> = new Set([
  'Completed',
  'Cancelled',
]);

/**
 * Explicit allowed transitions for the outpatient queue state machine.
 */
export const ALLOWED_QUEUE_TRANSITIONS: Record<QueueStatus, readonly QueueStatus[]> = {
  Waiting: ['Called', 'Skipped', 'No Show', 'Cancelled'],
  Called: ['In Consultation', 'Waiting', 'Skipped', 'No Show', 'Cancelled'],
  'In Consultation': ['Completed'],
  Skipped: ['Waiting', 'Called', 'No Show', 'Cancelled'],
  'No Show': ['Waiting'], // Explicit authorized reactivation only
  Completed: [],
  Cancelled: [],
};

/**
 * Transitions that represent clinical consultation actions (Doctor only).
 */
export const DOCTOR_ONLY_TARGET_STATUSES: ReadonlySet<QueueStatus> = new Set([
  'In Consultation',
  'Completed',
]);

/**
 * Transitions that require a reason for audit traceability.
 */
export const REASON_REQUIRED_STATUSES: ReadonlySet<QueueStatus> = new Set([
  'Skipped',
  'No Show',
  'Cancelled',
]);

export function canTransitionQueueStatus(from: QueueStatus, to: QueueStatus): boolean {
  if (from === to) return false;
  return ALLOWED_QUEUE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function isRoleAllowedForQueueTransition(
  role: UserRole,
  from: QueueStatus,
  to: QueueStatus
): { allowed: boolean; reason?: string } {
  if (role === 'patient') {
    return { allowed: false, reason: 'Patients cannot modify queue status.' };
  }
  // Explicit reactivation of No Show requires admin or doctor.
  if (from === 'No Show' && to === 'Waiting') {
    if (role === 'admin' || role === 'super_admin' || role === 'doctor') {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Not authorized to reactivate a No Show entry.' };
  }
  // Clinical consultation transitions are doctor-only.
  if (DOCTOR_ONLY_TARGET_STATUSES.has(to)) {
    if (role === 'doctor') return { allowed: true };
    return {
      allowed: false,
      reason: `Only doctors can transition a patient to "${to}".`,
    };
  }
  // Front-desk & calling actions allowed for admin, doctor, super_admin.
  if (role === 'admin' || role === 'doctor' || role === 'super_admin') {
    return { allowed: true };
  }
  return { allowed: false, reason: 'Not authorized to update queue status.' };
}

/**
 * Predictable priority ranking (lower number = higher priority).
 * Emergency always comes first; Senior retains backward compatibility with seed data.
 */
const PRIORITY_RANK: Record<QueuePriority, number> = {
  Emergency: 0,
  Urgent: 1,
  Senior: 2,
  Normal: 3,
};

export function getPriorityRank(priority: QueuePriority): number {
  return PRIORITY_RANK[priority] ?? 3;
}

/**
 * Deterministic queue comparator:
 * 1. Priority (Emergency → Urgent → Senior → Normal)
 * 2. Token number ascending (FIFO within same priority)
 */
export function compareQueueEntries(a: QueueEntry, b: QueueEntry): number {
  const prioDiff = getPriorityRank(a.priority) - getPriorityRank(b.priority);
  if (prioDiff !== 0) return prioDiff;
  return a.tokenNumber - b.tokenNumber;
}

/**
 * Centralized deterministic demo-safe token allocator scoped to (doctorId, sessionDate).
 * Cancelled and completed tokens stay in history and are never reused on the same date.
 */
export function allocateNextToken(
  queue: readonly QueueEntry[],
  doctorId: string,
  sessionDate: string
): number {
  const sameSession = queue.filter(
    (q) => q.doctorId === doctorId && (q.sessionDate ?? sessionDate) === sessionDate
  );
  const maxToken = sameSession.reduce((max, q) => Math.max(max, q.tokenNumber), 0);
  return maxToken + 1;
}

/**
 * Checks whether a patient already has an active queue entry for the given session date.
 */
export function findActiveQueueEntryForPatient(
  queue: readonly QueueEntry[],
  patientId: string,
  sessionDate: string,
  doctorId?: string
): QueueEntry | undefined {
  return queue.find(
    (q) =>
      q.patientId === patientId &&
      (q.sessionDate ?? sessionDate) === sessionDate &&
      (!doctorId || q.doctorId === doctorId) &&
      ACTIVE_QUEUE_STATUSES.has(q.status)
  );
}

/**
 * Returns the next eligible waiting patient for a doctor on a given date.
 */
export function selectNextWaitingEntry(
  queue: readonly QueueEntry[],
  doctorId: string,
  sessionDate: string
): QueueEntry | undefined {
  const waiting = queue.filter(
    (q) =>
      q.doctorId === doctorId &&
      (q.sessionDate ?? sessionDate) === sessionDate &&
      q.status === 'Waiting'
  );
  return [...waiting].sort(compareQueueEntries)[0];
}

/**
 * Computes human-friendly elapsed minutes from an HH:mm check-in string
 * or ISO timestamp against `now`.
 */
export function formatElapsedSince(timeOrIso: string | undefined, now: Date = new Date()): string {
  if (!timeOrIso) return '—';
  let startMs: number | null = null;

  if (/^\d{2}:\d{2}$/.test(timeOrIso)) {
    const [h, m] = timeOrIso.split(':').map(Number);
    const d = new Date(now);
    d.setHours(h, m, 0, 0);
    startMs = d.getTime();
  } else {
    const parsed = Date.parse(timeOrIso);
    if (Number.isFinite(parsed)) startMs = parsed;
  }

  if (startMs === null) return '—';
  const diffMin = Math.max(0, Math.floor((now.getTime() - startMs) / 60000));
  if (diffMin < 1) return '<1m';
  if (diffMin < 60) return `${diffMin}m`;
  const hrs = Math.floor(diffMin / 60);
  const rem = diffMin % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}
