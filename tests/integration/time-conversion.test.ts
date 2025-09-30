/**
 * Integration tests for time conversion utilities
 * Tests the conversion of human-readable time to microseconds
 */

import { describe, test, expect } from '@jest/globals';
import { TimeConverterService, TimeConversionError } from '../../src/services/TimeConverterService';

describe('Time Conversion Integration', () => {
  describe('Basic Time Units', () => {
    test('should convert seconds to microseconds', () => {
      expect(TimeConverterService.convertToMicroseconds('1s')).toBe(1_000_000);
      expect(TimeConverterService.convertToMicroseconds('5s')).toBe(5_000_000);
      expect(TimeConverterService.convertToMicroseconds('10s')).toBe(10_000_000);
    });

    test('should convert milliseconds to microseconds', () => {
      expect(TimeConverterService.convertToMicroseconds('1ms')).toBe(1_000);
      expect(TimeConverterService.convertToMicroseconds('5ms')).toBe(5_000);
      expect(TimeConverterService.convertToMicroseconds('100ms')).toBe(100_000);
    });

    test('should convert microseconds to microseconds', () => {
      expect(TimeConverterService.convertToMicroseconds('1us')).toBe(1);
      expect(TimeConverterService.convertToMicroseconds('500us')).toBe(500);
      expect(TimeConverterService.convertToMicroseconds('1000us')).toBe(1_000);
    });

    test('should convert nanoseconds to microseconds', () => {
      expect(TimeConverterService.convertToMicroseconds('1000ns')).toBe(1);
      expect(TimeConverterService.convertToMicroseconds('5000ns')).toBe(5);
      expect(TimeConverterService.convertToMicroseconds('1000000ns')).toBe(1_000);
    });
  });

  describe('Alternative Unit Formats', () => {
    test('should handle long-form unit names', () => {
      const testCases = [
        { input: '1second', expected: 1_000_000 },
        { input: '5seconds', expected: 5_000_000 },
        { input: '1millisecond', expected: 1_000 },
        { input: '100milliseconds', expected: 100_000 },
        { input: '1microsecond', expected: 1 },
        { input: '500microseconds', expected: 500 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle abbreviated unit names', () => {
      const testCases = [
        { input: '1sec', expected: 1_000_000 },
        { input: '5secs', expected: 5_000_000 },
        { input: '1msec', expected: 1_000 },
        { input: '100msecs', expected: 100_000 },
        { input: '1usec', expected: 1 },
        { input: '500usecs', expected: 500 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle Greek letter notation', () => {
      const testCases = [
        { input: '1μs', expected: 1 },
        { input: '500μs', expected: 500 },
        { input: '1000μs', expected: 1_000 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Decimal Values', () => {
    test('should handle decimal seconds', () => {
      const testCases = [
        { input: '0.5s', expected: 500_000 },
        { input: '1.5s', expected: 1_500_000 },
        { input: '0.001s', expected: 1_000 },
        { input: '0.1s', expected: 100_000 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle decimal milliseconds', () => {
      const testCases = [
        { input: '0.5ms', expected: 500 },
        { input: '1.5ms', expected: 1_500 },
        { input: '10.5ms', expected: 10_500 },
        { input: '0.1ms', expected: 100 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Whitespace Tolerance', () => {
    test('should handle whitespace around time values', () => {
      const testCases = [
        { input: ' 1ms ', expected: 1_000 },
        { input: '  5s  ', expected: 5_000_000 },
        { input: '\t100us\t', expected: 100 },
        { input: '\n10ms\n', expected: 10_000 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle whitespace between number and unit', () => {
      const testCases = [
        { input: '1 ms', expected: 1_000 },
        { input: '5  s', expected: 5_000_000 },
        { input: '100\tus', expected: 100 },
        { input: '10\nms', expected: 10_000 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Case Insensitivity', () => {
    test('should handle different cases for units', () => {
      const testCases = [
        { input: '1MS', expected: 1_000 },
        { input: '5S', expected: 5_000_000 },
        { input: '100US', expected: 100 },
        { input: '1Ms', expected: 1_000 },
        { input: '5s', expected: 5_000_000 },
        { input: '100Us', expected: 100 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Edge Cases', () => {
    test('should handle zero values', () => {
      const testCases = [
        { input: '0ms', expected: 0 },
        { input: '0s', expected: 0 },
        { input: '0us', expected: 0 },
        { input: '0.0ms', expected: 0 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle very large values', () => {
      const testCases = [
        { input: '1000s', expected: 1_000_000_000 },
        { input: '999999ms', expected: 999_999_000 },
        { input: '1000000us', expected: 1_000_000 }
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle very small values', () => {
      const testCases = [
        { input: '0.001ms', expected: 1 },
        { input: '0.0001s', expected: 100 },
        { input: '1ns', expected: 0 } // Rounds down to 0 microseconds
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Precision and Rounding', () => {
    test('should round nanoseconds to nearest microsecond', () => {
      const testCases = [
        { input: '1500ns', expected: 2 }, // 1.5us rounds to 2us
        { input: '1400ns', expected: 1 }, // 1.4us rounds to 1us
        { input: '999ns', expected: 1 },  // 0.999us rounds to 1us
        { input: '500ns', expected: 1 }   // 0.5us rounds to 1us
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });

    test('should handle floating point precision for small decimals', () => {
      const testCases = [
        { input: '0.0015ms', expected: 2 }, // 1.5us rounds to 2us
        { input: '0.0014ms', expected: 1 }, // 1.4us rounds to 1us
        { input: '0.0005ms', expected: 1 }  // 0.5us rounds to 1us
      ];

      testCases.forEach(({ input, expected }) => {
        expect(TimeConverterService.convertToMicroseconds(input)).toBe(expected);
      });
    });
  });

  describe('Error Cases', () => {
    test('should handle invalid input formats', () => {
      const invalidInputs = [
        'invalid',
        '1',
        'ms',
        '1xyz',
        'abc1ms',
        '',
        ' ',
        '1.2.3ms',
        '1 2 ms'
      ];

      invalidInputs.forEach(input => {
        expect(() => TimeConverterService.convertToMicroseconds(input)).toThrow(TimeConversionError);
      });
    });

    test('should handle negative values', () => {
      const negativeInputs = [
        '-1ms',
        '-5s',
        '-100us'
      ];

      negativeInputs.forEach(input => {
        expect(() => TimeConverterService.convertToMicroseconds(input)).toThrow(TimeConversionError);
        expect(() => TimeConverterService.convertToMicroseconds(input)).toThrow('Time values must be positive');
      });
    });

    test('should handle unsupported time units', () => {
      const unsupportedInputs = [
        '1h',
        '1m',
        '1min',
        '1hour',
        '1day'
      ];

      unsupportedInputs.forEach(input => {
        expect(() => TimeConverterService.convertToMicroseconds(input)).toThrow(TimeConversionError);
      });
    });
  });

  describe('Helper Methods', () => {
    test('should validate time format', () => {
      expect(TimeConverterService.isValidTimeFormat('1ms')).toBe(true);
      expect(TimeConverterService.isValidTimeFormat('invalid')).toBe(false);
    });

    test('should format microseconds back to human readable', () => {
      expect(TimeConverterService.formatMicroseconds(1_000)).toBe('1ms');
      expect(TimeConverterService.formatMicroseconds(1_000_000)).toBe('1s');
      expect(TimeConverterService.formatMicroseconds(500)).toBe('500us');
    });

    test('should compare time strings', () => {
      expect(TimeConverterService.compareTimeStrings('1ms', '2ms')).toBe(-1);
      expect(TimeConverterService.compareTimeStrings('1s', '1000ms')).toBe(0);
      expect(TimeConverterService.compareTimeStrings('2ms', '1ms')).toBe(1);
    });
  });
});