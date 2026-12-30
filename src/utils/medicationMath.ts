import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns';

export type DosingPattern = 'OD' | 'BD' | 'TDS' | 'QID' | 'SOS' | 'QOD' | 'WEEKLY';

export const DOSING_TIMES_MAP: Record<DosingPattern, string[]> = {
  OD: ['09:00'],
  BD: ['09:00', '21:00'],
  TDS: ['08:00', '14:00', '20:00'],
  QID: ['06:00', '12:00', '18:00', '22:00'],
  SOS: [],
  QOD: ['09:00'],
  WEEKLY: ['09:00'],
};

export function getDosesPerDay(pattern: DosingPattern): number {
  switch (pattern) {
    case 'OD':
      return 1;
    case 'BD':
      return 2;
    case 'TDS':
      return 3;
    case 'QID':
      return 4;
    case 'QOD':
      return 0.5;
    case 'WEEKLY':
      return 1 / 7;
    case 'SOS':
    default:
      return 0;
  }
}

export interface TotalQuantityInput {
  pattern: DosingPattern;
  doseUnitsPerIntake: number;
  durationDays: number;
  sosMaxUnits?: number;
}

/**
 * Computes discrete prescribed quantities using exact scheduled occurrences
 * so QOD and WEEKLY never disagree with their calendar schedule.
 */
export function calculatePrescribedQuantity(input: TotalQuantityInput): number {
  const days = Math.max(1, Math.floor(input.durationDays));
  const perIntake = Math.max(0, input.doseUnitsPerIntake);

  if (input.pattern === 'SOS') {
    return Math.max(0, Math.ceil(input.sosMaxUnits ?? perIntake * days));
  }
  const occurrences = generateCourseOccurrenceDates('2026-01-01', days, input.pattern);
  return Math.max(0, Math.ceil(occurrences.length * perIntake));
}

export interface CourseOccurrence {
  dateYmd: string;
  timeHm: string;
}

/**
 * Generates actual dated occurrences for the entire prescribed interval (inclusive start,
 * exclusive start + durationDays). SOS returns [] because as-needed medications must not
 * generate mandatory scheduled doses.
 */
export function generateCourseOccurrenceDates(
  startDateIso: string,
  durationDays: number,
  pattern: DosingPattern,
  customTimes?: string[]
): CourseOccurrence[] {
  if (pattern === 'SOS') return [];
  const start = parseISO(startDateIso);
  const days = Math.max(1, Math.floor(durationDays));
  const times = customTimes && customTimes.length > 0 ? customTimes : DOSING_TIMES_MAP[pattern];
  const step = pattern === 'QOD' ? 2 : pattern === 'WEEKLY' ? 7 : 1;

  const occurrences: CourseOccurrence[] = [];
  for (let offset = 0; offset < days; offset += step) {
    const dateYmd = format(addDays(start, offset), 'yyyy-MM-dd');
    for (const timeHm of times) {
      occurrences.push({ dateYmd, timeHm });
    }
  }
  return occurrences;
}

export interface RefillEstimateInput {
  pattern: DosingPattern;
  doseUnitsPerIntake: number;
  actualRemainingUnits: number | null;
  startDateIso: string;
  durationDays: number;
  referenceDateIso?: string;
}

export interface RefillEstimateResult {
  courseEndDateIso: string;
  expectedDepletionDays: number | null;
  estimatedRunOutDateIso: string | null;
  needsRefillReview: boolean;
  daysLeftInCourse: number;
  status: 'on_track' | 'low_supply' | 'completed' | 'as_needed' | 'supply_unconfirmed';
}

/**
 * Separates prescribed course duration from expected supply depletion and
 * actual remaining medicine quantity. Never auto-renews a prescription.
 * Rule: course runs [startDate, startDate + durationDays) (inclusive start, exclusive end).
 */
export function estimateRefill(input: RefillEstimateInput): RefillEstimateResult {
  const start = parseISO(input.startDateIso);
  const reference = input.referenceDateIso ? parseISO(input.referenceDateIso) : new Date();
  const courseEnd = addDays(start, Math.max(0, input.durationDays));
  const daysLeftInCourse = Math.max(0, differenceInCalendarDays(courseEnd, reference));

  if (daysLeftInCourse === 0) {
    return {
      courseEndDateIso: courseEnd.toISOString(),
      expectedDepletionDays: input.actualRemainingUnits === null ? null : 0,
      estimatedRunOutDateIso: null,
      needsRefillReview: false,
      daysLeftInCourse: 0,
      status: 'completed',
    };
  }

  if (input.actualRemainingUnits === null) {
    return {
      courseEndDateIso: courseEnd.toISOString(),
      expectedDepletionDays: null,
      estimatedRunOutDateIso: null,
      needsRefillReview: false,
      daysLeftInCourse,
      status: input.pattern === 'SOS' ? 'as_needed' : 'supply_unconfirmed',
    };
  }

  if (input.pattern === 'SOS') {
    return {
      courseEndDateIso: courseEnd.toISOString(),
      expectedDepletionDays: null,
      estimatedRunOutDateIso: null,
      needsRefillReview: input.actualRemainingUnits <= input.doseUnitsPerIntake * 2,
      daysLeftInCourse,
      status: 'as_needed',
    };
  }

  const dailyConsumption = getDosesPerDay(input.pattern) * input.doseUnitsPerIntake;
  const expectedDepletionDays =
    dailyConsumption > 0 ? Math.floor(Math.max(0, input.actualRemainingUnits) / dailyConsumption) : 0;
  const runOutDate = addDays(reference, expectedDepletionDays);

  let status: RefillEstimateResult['status'] = 'on_track';
  if (expectedDepletionDays <= 3 || expectedDepletionDays < daysLeftInCourse) {
    status = 'low_supply';
  }

  return {
    courseEndDateIso: courseEnd.toISOString(),
    expectedDepletionDays,
    estimatedRunOutDateIso: runOutDate.toISOString(),
    needsRefillReview: expectedDepletionDays <= 3 && daysLeftInCourse > 0,
    daysLeftInCourse,
    status,
  };
}

/**
 * Returns null when there are no reported Taken/Missed/Skipped doses so UI displays
 * "No reports yet" instead of a misleading 100%.
 * Skipped doses are included in the denominator.
 */
export function calculateAdherenceRate(
  confirmed: number,
  missed: number,
  skipped = 0
): number | null {
  const total = confirmed + missed + skipped;
  if (total === 0) return null;
  return Math.round((confirmed / total) * 100);
}

/**
 * Determines whether a scheduled date (YYYY-MM-DD) is strictly in the future relative
 * to the clinic reference date (prevents early confirmation of future doses).
 */
export function isFutureDoseDate(scheduledDateYmd: string, referenceDateIso?: string): boolean {
  const todayYmd = referenceDateIso
    ? referenceDateIso.slice(0, 10)
    : format(new Date(), 'yyyy-MM-dd');
  return scheduledDateYmd > todayYmd;
}

/**
 * Generates a deterministic idempotency key to prevent duplicate dose reminders.
 */
export function createReminderKey(scheduleId: string, dateYmd: string, timeHm: string): string {
  return `${scheduleId}::${dateYmd}::${timeHm}`;
}
