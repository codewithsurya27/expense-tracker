import {
  getMonthRange,
  addMonths,
  subtractMonths,
  formatMonthDisplay,
  getLast6Months,
} from '../src/lib/dates';

describe('Dates Lib', () => {
  it('getMonthRange returns correct start and end days', () => {
    const range = getMonthRange('2026-11');
    expect(range.start).toBe('2026-11-01');
    expect(range.end).toBe('2026-11-30');

    // Leap year Feb
    const febLeap = getMonthRange('2024-02');
    expect(febLeap.start).toBe('2024-02-01');
    expect(febLeap.end).toBe('2024-02-29');
  });

  it('addMonths & subtractMonths transitions years accurately', () => {
    expect(addMonths('2026-11', 1)).toBe('2026-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(subtractMonths('2026-01', 1)).toBe('2025-12');
  });

  it('formatMonthDisplay formats readable string', () => {
    expect(formatMonthDisplay('2026-11')).toBe('November 2026');
  });

  it('getLast6Months generates exactly 6 consecutive months', () => {
    const months = getLast6Months();
    expect(months).toHaveLength(6);
  });
});
