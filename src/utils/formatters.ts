import { format, parseISO, differenceInYears } from 'date-fns';

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe % 1) > 0.001;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(safe);
}

export function formatDate(dateStr?: string, pattern = 'dd MMM yyyy'): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), pattern);
  } catch {
    return dateStr;
  }
}

export function formatDateTime(dateStr?: string): string {
  if (!dateStr) return '—';
  try {
    return format(parseISO(dateStr), 'dd MMM yyyy, hh:mm a');
  } catch {
    return dateStr;
  }
}

export function calculateAge(dob?: string): number {
  if (!dob) return 0;
  try {
    return Math.max(0, differenceInYears(new Date(), parseISO(dob)));
  } catch {
    return 0;
  }
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

let idCounter = 0;

export function generateId(prefix: string): string {
  idCounter += 1;
  const ts = Date.now().toString(36).toUpperCase();
  const seq = idCounter.toString(36).toUpperCase().padStart(2, '0');
  const rnd = Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, '0');
  return `${prefix}-${ts}${seq}${rnd}`.toUpperCase();
}
