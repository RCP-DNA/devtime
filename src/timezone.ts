export const DEFAULT_TIMEZONE = 'Asia/Tokyo';

type DateTimeParts = {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
  second: string;
};

export function resolveTimeZone(requested?: string): string {
  if (requested) return requested;
  return DEFAULT_TIMEZONE;
}

export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

function formatToParts(date: Date, timeZone: string): DateTimeParts {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);

  const value = (type: string) => parts.find((part) => part.type === type)?.value;
  const year = value('year');
  const month = value('month');
  const day = value('day');
  const hour = value('hour');
  const minute = value('minute');
  const second = value('second');
  if (!year || !month || !day || !hour || !minute || !second) {
    throw new Error('Failed to format date/time parts');
  }

  return { year, month, day, hour, minute, second };
}

function formatOffset(totalMinutes: number): string {
  const sign = totalMinutes >= 0 ? '+' : '-';
  const abs = Math.abs(totalMinutes);
  const hours = String(Math.floor(abs / 60)).padStart(2, '0');
  const minutes = String(abs % 60).padStart(2, '0');
  return `${sign}${hours}:${minutes}`;
}

function timezoneOffsetMinutes(date: Date, timeZone: string): number {
  const parts = formatToParts(date, timeZone);
  const timestampAtZoneWallClockAsUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second)
  );

  // formatToParts has second precision, so compare with date truncated to second.
  const timestampUtcTruncated = Math.floor(date.getTime() / 1000) * 1000;
  const offsetMinutes = Math.round((timestampAtZoneWallClockAsUtc - timestampUtcTruncated) / 60000);
  if (!Number.isFinite(offsetMinutes) || offsetMinutes < -14 * 60 || offsetMinutes > 14 * 60) {
    throw new Error(`Invalid timezone offset computed for ${timeZone}`);
  }
  return offsetMinutes;
}

export function formatYmdHms(date: Date, timeZone: string): string {
  const { year, month, day, hour, minute, second } = formatToParts(date, timeZone);
  return `${year}-${month}-${day} ${hour}:${minute}:${second}`;
}

export function formatISO8601WithTimezone(date: Date, timeZone: string): string {
  const { year, month, day, hour, minute, second } = formatToParts(date, timeZone);
  const offset = formatOffset(timezoneOffsetMinutes(date, timeZone));
  return `${year}-${month}-${day}T${hour}:${minute}:${second}${offset}`;
}
