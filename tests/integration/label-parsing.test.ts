/**
 * Integration tests for label parsing from natural language
 * Tests the extraction of Kubernetes label selectors from user input
 */

import { describe, test, expect } from '@jest/globals';
import { LabelParserService, LabelParsingError } from '../../src/services/LabelParserService';

describe('Label Parsing Integration', () => {
  describe('Single Label Extraction', () => {
    test('should extract single label from priority setting command', () => {
      const input = 'Set priority for pods with app=nginx';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([{ key: 'app', value: 'nginx' }]);
      expect(result.labelMap).toEqual({ app: 'nginx' });
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    test('should extract single label from execution time command', () => {
      const input = 'Set execution time 5ms for pods with tier=frontend';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([{ key: 'tier', value: 'frontend' }]);
      expect(result.labelMap).toEqual({ tier: 'frontend' });
    });

    test('should extract label with different key names', () => {
      const testCases = [
        { input: 'Set priority for pods with environment=production', expected: [{ key: 'environment', value: 'production' }] },
        { input: 'Set priority for pods with role=worker', expected: [{ key: 'role', value: 'worker' }] },
        { input: 'Set priority for pods with version=v1.2.3', expected: [{ key: 'version', value: 'v1.2.3' }] }
      ];

      testCases.forEach(({ input, expected }) => {
        const result = LabelParserService.parseLabels(input);
        expect(result.labels).toEqual(expected);
      });
    });
  });

  describe('Multiple Labels Extraction', () => {
    test('should extract multiple labels separated by commas', () => {
      const input = 'Set priority for pods with app=web,tier=frontend';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([
        { key: 'app', value: 'web' },
        { key: 'tier', value: 'frontend' }
      ]);
      expect(result.labelMap).toEqual({
        app: 'web',
        tier: 'frontend'
      });
    });

    test('should extract multiple labels with spaces around separators', () => {
      const input = 'Set priority for pods with app = nginx , tier = frontend , role = server';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([
        { key: 'app', value: 'nginx' },
        { key: 'tier', value: 'frontend' },
        { key: 'role', value: 'server' }
      ]);
    });

    test('should handle complex multi-label scenarios', () => {
      const input = 'High priority and 10ms time slice for database pods with app=postgres,role=primary,environment=prod';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([
        { key: 'app', value: 'postgres' },
        { key: 'role', value: 'primary' },
        { key: 'environment', value: 'prod' }
      ]);
    });
  });

  describe('Whitespace Tolerance', () => {
    test('should handle various whitespace patterns', () => {
      const testCases = [
        'Set priority for pods with app=nginx',
        'Set priority for pods with app =nginx',
        'Set priority for pods with app= nginx',
        'Set priority for pods with app = nginx',
        'Set priority for pods with  app  =  nginx  '
      ];

      testCases.forEach(input => {
        const result = LabelParserService.parseLabels(input);
        expect(result.labels).toEqual([{ key: 'app', value: 'nginx' }]);
      });
    });

    test('should handle whitespace in multi-label scenarios', () => {
      const input = 'Set priority for pods with app=web , tier=frontend,  role =  server';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([
        { key: 'app', value: 'web' },
        { key: 'tier', value: 'frontend' },
        { key: 'role', value: 'server' }
      ]);
    });
  });

  describe('Label Key Validation', () => {
    test('should extract valid Kubernetes label keys', () => {
      const testCases = [
        { input: 'Set priority for pods with app-name=nginx', expected: [{ key: 'app-name', value: 'nginx' }] },
        { input: 'Set priority for pods with app_version=1.0', expected: [{ key: 'app_version', value: '1.0' }] },
        { input: 'Set priority for pods with example.com/app=nginx', expected: [{ key: 'example.com/app', value: 'nginx' }] }
      ];

      testCases.forEach(({ input, expected }) => {
        const result = LabelParserService.parseLabels(input);
        expect(result.labels).toEqual(expected);
      });
    });
  });

  describe('Error Cases', () => {
    test('should handle input without any labels', () => {
      const input = 'Set priority for pods';
      
      expect(() => LabelParserService.parseLabels(input)).toThrow(LabelParsingError);
      expect(() => LabelParserService.parseLabels(input)).toThrow('No labels found in instruction');
    });

    test('should handle malformed label syntax', () => {
      const invalidInputs = [
        'Set priority for pods with app',
        'Set priority for pods with =nginx',
        'Set priority for pods with app=',
        'Set priority for pods with app==nginx',
        'Set priority for pods with app nginx'
      ];

      invalidInputs.forEach(input => {
        expect(() => LabelParserService.parseLabels(input)).toThrow(LabelParsingError);
      });
    });
  });

  describe('Case Sensitivity', () => {
    test('should preserve case in label keys and values', () => {
      const input = 'Set priority for pods with App=Nginx,TIER=Frontend';
      
      const result = LabelParserService.parseLabels(input);
      expect(result.labels).toEqual([
        { key: 'App', value: 'Nginx' },
        { key: 'TIER', value: 'Frontend' }
      ]);
    });
  });

  describe('Special Characters in Values', () => {
    test('should handle special characters in label values', () => {
      const testCases = [
        { input: 'Set priority for pods with app=nginx-1.0', expected: [{ key: 'app', value: 'nginx-1.0' }] },
        { input: 'Set priority for pods with version=v1.2.3-alpha', expected: [{ key: 'version', value: 'v1.2.3-alpha' }] },
        { input: 'Set priority for pods with tag=2023.12.01', expected: [{ key: 'tag', value: '2023.12.01' }] }
      ];

      testCases.forEach(({ input, expected }) => {
        const result = LabelParserService.parseLabels(input);
        expect(result.labels).toEqual(expected);
      });
    });
  });

  describe('Helper Methods', () => {
    test('should check if instruction has labels', () => {
      expect(LabelParserService.hasLabels('Set priority for pods with app=nginx')).toBe(true);
      expect(LabelParserService.hasLabels('Set priority for pods')).toBe(false);
    });

    test('should extract label map directly', () => {
      const input = 'Set priority for pods with app=nginx,tier=web';
      const labelMap = LabelParserService.extractLabelMap(input);
      
      expect(labelMap).toEqual({
        app: 'nginx',
        tier: 'web'
      });
    });
  });
});