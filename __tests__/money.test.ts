import {
  toMinorUnits,
  fromMinorUnits,
  formatMoney,
  parseMoney,
  addMoney,
  subtractMoney,
} from '../src/lib/money';

describe('Money Lib (Minor Units Integer Precision)', () => {
  describe('toMinorUnits', () => {
    it('converts decimal major units to integer minor units', () => {
      expect(toMinorUnits(10.5)).toBe(1050);
      expect(toMinorUnits(0)).toBe(0);
      expect(toMinorUnits(0.01)).toBe(1);
      expect(toMinorUnits(100)).toBe(10000);
      expect(toMinorUnits(1.005)).toBe(101); // rounded properly
    });

    it('handles negative amounts correctly', () => {
      expect(toMinorUnits(-25.5)).toBe(-2550);
    });
  });

  describe('fromMinorUnits', () => {
    it('converts integer minor units back to decimal major currency', () => {
      expect(fromMinorUnits(1050)).toBe(10.5);
      expect(fromMinorUnits(0)).toBe(0);
      expect(fromMinorUnits(1)).toBe(0.01);
      expect(fromMinorUnits(10000)).toBe(100);
    });
  });

  describe('parseMoney', () => {
    it('parses formatted string inputs into minor units', () => {
      expect(parseMoney('10.50')).toBe(1050);
      expect(parseMoney('1,234.56')).toBe(123456);
      expect(parseMoney('100')).toBe(10000);
      expect(parseMoney('')).toBe(0);
      expect(parseMoney('invalid')).toBe(0);
    });
  });

  describe('addMoney & subtractMoney', () => {
    it('accurately computes addition and subtraction without floating point errors', () => {
      expect(addMoney(1050, 2050)).toBe(3100);
      expect(subtractMoney(5000, 1550)).toBe(3450);
    });
  });
});
