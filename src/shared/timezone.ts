export interface ExchangeSessionSpec {
  mic: string;
  city: string;
  label: string;
  ianaTimezone: string;
  openHour: number;
  openMinute: number;
  closeHour: number;
  closeMinute: number;
}

export interface ExchangeSessionStatus {
  mic: string;
  city: string;
  label: string;
  ianaTimezone: string;
  localTime: string;
  localDate: string;
  status: 'OPEN' | 'CLOSED';
}

export const MAJOR_EXCHANGE_SESSIONS: readonly ExchangeSessionSpec[] = [
  { mic: 'XTKS', city: 'Tokyo', label: 'TSE', ianaTimezone: 'Asia/Tokyo', openHour: 9, openMinute: 0, closeHour: 15, closeMinute: 30 },
  { mic: 'XLON', city: 'London', label: 'LSE', ianaTimezone: 'Europe/London', openHour: 8, openMinute: 0, closeHour: 16, closeMinute: 30 },
  { mic: 'XETR', city: 'Frankfurt', label: 'XETRA', ianaTimezone: 'Europe/Berlin', openHour: 9, openMinute: 0, closeHour: 17, closeMinute: 30 },
  { mic: 'XNYS', city: 'New York', label: 'NYSE/NASDAQ', ianaTimezone: 'America/New_York', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  { mic: 'XTSE', city: 'Toronto', label: 'TSX', ianaTimezone: 'America/Toronto', openHour: 9, openMinute: 30, closeHour: 16, closeMinute: 0 },
  { mic: 'XASX', city: 'Sydney', label: 'ASX', ianaTimezone: 'Australia/Sydney', openHour: 10, openMinute: 0, closeHour: 16, closeMinute: 0 },
];

/**
 * TradingView Lightweight Charts v5 requires UTCTimestamp in seconds (never ms).
 */
export function assertUtcSeconds(ts: number): number {
  if (!Number.isInteger(ts) || ts <= 0 || ts > 9_999_999_999) {
    throw new Error(`Invalid UTC epoch seconds timestamp: ${ts}`);
  }
  return ts;
}

export function formatExchangeLocalTime(
  utcSeconds: number,
  ianaTimezone: string,
): { localTime: string; localDate: string; weekday: string; hour: number; minute: number } {
  assertUtcSeconds(utcSeconds);
  const date = new Date(utcSeconds * 1000);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: ianaTimezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);

  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  const hour = Number(get('hour')) % 24;
  const minute = Number(get('minute'));
  return {
    localTime: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
    localDate: `${get('year')}-${get('month')}-${get('day')}`,
    weekday: get('weekday'),
    hour,
    minute,
  };
}

export function getExchangeSessionStatus(
  spec: ExchangeSessionSpec,
  nowUtcSeconds: number = Math.floor(Date.now() / 1000),
): ExchangeSessionStatus {
  const formatted = formatExchangeLocalTime(nowUtcSeconds, spec.ianaTimezone);
  const isWeekend = formatted.weekday === 'Sat' || formatted.weekday === 'Sun';
  const currentMins = formatted.hour * 60 + formatted.minute;
  const openMins = spec.openHour * 60 + spec.openMinute;
  const closeMins = spec.closeHour * 60 + spec.closeMinute;
  const isOpen = !isWeekend && currentMins >= openMins && currentMins < closeMins;

  return {
    mic: spec.mic,
    city: spec.city,
    label: spec.label,
    ianaTimezone: spec.ianaTimezone,
    localTime: formatted.localTime,
    localDate: formatted.localDate,
    status: isOpen ? 'OPEN' : 'CLOSED',
  };
}

export function getAllExchangeSessionStatuses(
  nowUtcSeconds: number = Math.floor(Date.now() / 1000),
): ExchangeSessionStatus[] {
  return MAJOR_EXCHANGE_SESSIONS.map((spec) => getExchangeSessionStatus(spec, nowUtcSeconds));
}
