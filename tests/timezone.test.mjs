import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_TIMEZONE,
  formatISO8601WithTimezone,
  formatYmdHms,
  isValidTimeZone,
  resolveTimeZone,
} from '../dist/timezone.js';

test('resolveTimeZone defaults to JST', () => {
  assert.equal(DEFAULT_TIMEZONE, 'Asia/Tokyo');
  assert.equal(resolveTimeZone(), 'Asia/Tokyo');
  assert.equal(resolveTimeZone('UTC'), 'UTC');
});

test('validates IANA timezone names', () => {
  assert.equal(isValidTimeZone('Asia/Tokyo'), true);
  assert.equal(isValidTimeZone('America/New_York'), true);
  assert.equal(isValidTimeZone('Invalid/Timezone'), false);
});

test('formats JST and UTC offsets correctly', () => {
  const date = new Date('2026-02-08T04:06:53.000Z');
  assert.equal(formatISO8601WithTimezone(date, 'Asia/Tokyo'), '2026-02-08T13:06:53+09:00');
  assert.equal(formatISO8601WithTimezone(date, 'UTC'), '2026-02-08T04:06:53+00:00');
});

test('formats DST boundary in America/New_York', () => {
  const beforeSpringForward = new Date('2026-03-08T06:59:59.000Z');
  const afterSpringForward = new Date('2026-03-08T07:00:00.000Z');
  const beforeFallBack = new Date('2026-11-01T05:59:59.000Z');
  const afterFallBack = new Date('2026-11-01T06:00:00.000Z');

  assert.equal(
    formatISO8601WithTimezone(beforeSpringForward, 'America/New_York'),
    '2026-03-08T01:59:59-05:00'
  );
  assert.equal(
    formatISO8601WithTimezone(afterSpringForward, 'America/New_York'),
    '2026-03-08T03:00:00-04:00'
  );
  assert.equal(
    formatISO8601WithTimezone(beforeFallBack, 'America/New_York'),
    '2026-11-01T01:59:59-04:00'
  );
  assert.equal(
    formatISO8601WithTimezone(afterFallBack, 'America/New_York'),
    '2026-11-01T01:00:00-05:00'
  );
});

test('formats non-hour offsets', () => {
  const date = new Date('2026-02-08T04:06:53.000Z');
  assert.equal(formatISO8601WithTimezone(date, 'Asia/Kolkata'), '2026-02-08T09:36:53+05:30');
  assert.equal(formatISO8601WithTimezone(date, 'Asia/Kathmandu'), '2026-02-08T09:51:53+05:45');
});

test('timestamp format stays timezone-aware', () => {
  const date = new Date('2026-02-08T04:06:53.000Z');
  assert.equal(formatYmdHms(date, 'Asia/Tokyo'), '2026-02-08 13:06:53');
  assert.equal(formatYmdHms(date, 'America/New_York'), '2026-02-07 23:06:53');
});
