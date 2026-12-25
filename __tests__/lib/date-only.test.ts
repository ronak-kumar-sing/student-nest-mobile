import { formatDateOnly } from '@/lib/dates';

describe('formatDateOnly', () => {
  it('runs east of IST, where a calendar date used to move back a day', () => {
    // Set by jest.global-setup.js (Asia/Tokyo is UTC+9).
    expect(new Date(2026, 11, 30).getTimezoneOffset()).toBe(-540);
  });

  it('shows the calendar day it was given', () => {
    expect(formatDateOnly('2026-12-30')).toBe('30 Dec 2026');
  });

  it('returns the input when it is not a date', () => {
    expect(formatDateOnly('soon')).toBe('soon');
  });
});
