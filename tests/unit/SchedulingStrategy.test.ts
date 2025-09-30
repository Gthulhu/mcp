/**
 * Unit tests for SchedulingStrategy model and validation schemas
 */

import { describe, test, expect } from '@jest/globals';
import {
  // Schemas
  LabelSelectorSchema,
  LabelSelectorsSchema,
  LabelSelectorMapSchema,
  StrategyType,
  PriorityLevel,
  MicrosecondsSchema,
  VruntimeBoostSchema,
  BaseStrategySchema,
  PriorityStrategySchema,
  TimeSliceStrategySchema,
  PriorityTimeSliceStrategySchema,
  SchedulingStrategySchema,
  CreateStrategyRequestSchema,
  CreateStrategyResponseSchema,
  ErrorResponseSchema,
  McpToolInputSchema,
  McpToolResponseSchema,
  McpSuccessResponseSchema,
  McpErrorResponseSchema,
  McpToolResponseUnionSchema,
  StrategyWithIdSchema,
  
  // Helper functions
  validateSchedulingStrategy,
  validateCreateStrategyRequest,
  validateMcpToolInput,
  safeValidate,
  formatValidationErrors,
  StrategyNameGenerator,
  
  // Types
  SchedulingStrategy,
  LabelSelectorMap,
  StrategyTypeEnum
} from '../../src/models/SchedulingStrategy';

describe('SchedulingStrategy Model', () => {
  describe('LabelSelector Schema Validation', () => {
    test('should validate correct label selector', () => {
      const validSelector = { key: 'app', value: 'nginx' };
      expect(() => LabelSelectorSchema.parse(validSelector)).not.toThrow();
    });

    test('should validate complex label keys', () => {
      const validSelectors = [
        { key: 'example.com/app', value: 'nginx' },
        { key: 'app-name', value: 'web-server' },
        { key: 'app_version', value: 'v1.0.0' },
        { key: 'tier', value: 'frontend' }
      ];

      validSelectors.forEach(selector => {
        expect(() => LabelSelectorSchema.parse(selector)).not.toThrow();
      });
    });

    test('should reject invalid label keys', () => {
      const invalidSelectors = [
        { key: '', value: 'nginx' }, // Empty key
        { key: '-app', value: 'nginx' }, // Starts with hyphen
        { key: 'app.', value: 'nginx' }, // Ends with dot
        { key: 'app..name', value: 'nginx' }, // Double dots
        { key: 'a'.repeat(254), value: 'nginx' }, // Too long
        { key: 'app/', value: 'nginx' } // Domain without name
      ];

      invalidSelectors.forEach(selector => {
        expect(() => LabelSelectorSchema.parse(selector)).toThrow();
      });
    });

    test('should reject invalid label values', () => {
      const invalidSelectors = [
        { key: 'app', value: 'nginx-' }, // Ends with hyphen
        { key: 'app', value: '-nginx' }, // Starts with hyphen
        { key: 'app', value: 'a'.repeat(64) } // Too long
      ];

      invalidSelectors.forEach(selector => {
        expect(() => LabelSelectorSchema.parse(selector)).toThrow();
      });
    });
  });

  describe('Strategy Type Validation', () => {
    test('should validate valid strategy types', () => {
      const validTypes = ['priority', 'time_slice', 'priority_time_slice'];
      validTypes.forEach(type => {
        expect(() => StrategyType.parse(type)).not.toThrow();
      });
    });

    test('should reject invalid strategy types', () => {
      const invalidTypes = ['invalid', 'PRIORITY', 'Priority', ''];
      invalidTypes.forEach(type => {
        expect(() => StrategyType.parse(type)).toThrow();
      });
    });
  });

  describe('Microseconds Schema Validation', () => {
    test('should validate valid microsecond values', () => {
      const validValues = [0, 1, 1000, 1000000, Number.MAX_SAFE_INTEGER];
      validValues.forEach(value => {
        expect(() => MicrosecondsSchema.parse(value)).not.toThrow();
      });
    });

    test('should reject invalid microsecond values', () => {
      const invalidValues = [-1, 1.5, NaN, Infinity, -Infinity];
      invalidValues.forEach(value => {
        expect(() => MicrosecondsSchema.parse(value)).toThrow();
      });
    });
  });

  describe('VruntimeBoost Schema Validation', () => {
    test('should validate valid vruntime boost values', () => {
      const validValues = [-1000000, -100, 0, 100, 1000000];
      validValues.forEach(value => {
        expect(() => VruntimeBoostSchema.parse(value)).not.toThrow();
      });
    });

    test('should reject invalid vruntime boost values', () => {
      const invalidValues = [-1000001, 1000001, 1.5, NaN];
      invalidValues.forEach(value => {
        expect(() => VruntimeBoostSchema.parse(value)).toThrow();
      });
    });
  });

  describe('Priority Strategy Schema', () => {
    test('should validate correct priority strategy', () => {
      const validStrategy = {
        name: 'priority-web-nginx',
        strategy_type: 'priority' as const,
        selector: { app: 'nginx', tier: 'web' },
        time_slice_us: 0,
        vruntime_boost: 100,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => PriorityStrategySchema.parse(validStrategy)).not.toThrow();
    });

    test('should reject priority strategy with non-zero time slice', () => {
      const invalidStrategy = {
        name: 'priority-web-nginx',
        strategy_type: 'priority' as const,
        selector: { app: 'nginx' },
        time_slice_us: 1000, // Should be 0 for priority strategy
        vruntime_boost: 100,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => PriorityStrategySchema.parse(invalidStrategy)).toThrow();
    });
  });

  describe('Time Slice Strategy Schema', () => {
    test('should validate correct time slice strategy', () => {
      const validStrategy = {
        name: 'timeslice-db-postgres',
        strategy_type: 'time_slice' as const,
        selector: { app: 'postgres', role: 'database' },
        time_slice_us: 5000,
        vruntime_boost: 0,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => TimeSliceStrategySchema.parse(validStrategy)).not.toThrow();
    });

    test('should reject time slice strategy with zero time slice', () => {
      const invalidStrategy = {
        name: 'timeslice-db-postgres',
        strategy_type: 'time_slice' as const,
        selector: { app: 'postgres' },
        time_slice_us: 0, // Should be > 0 for time slice strategy
        vruntime_boost: 0,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => TimeSliceStrategySchema.parse(invalidStrategy)).toThrow();
    });

    test('should reject time slice strategy with non-zero vruntime boost', () => {
      const invalidStrategy = {
        name: 'timeslice-db-postgres',
        strategy_type: 'time_slice' as const,
        selector: { app: 'postgres' },
        time_slice_us: 5000,
        vruntime_boost: 100, // Should be 0 for time slice strategy
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => TimeSliceStrategySchema.parse(invalidStrategy)).toThrow();
    });
  });

  describe('Combined Priority Time Slice Strategy Schema', () => {
    test('should validate correct combined strategy', () => {
      const validStrategy = {
        name: 'combined-critical-db',
        strategy_type: 'priority_time_slice' as const,
        selector: { app: 'postgres', environment: 'production' },
        time_slice_us: 10000,
        vruntime_boost: 500,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => PriorityTimeSliceStrategySchema.parse(validStrategy)).not.toThrow();
    });

    test('should reject combined strategy with zero time slice', () => {
      const invalidStrategy = {
        name: 'combined-critical-db',
        strategy_type: 'priority_time_slice' as const,
        selector: { app: 'postgres' },
        time_slice_us: 0, // Should be > 0 for combined strategy
        vruntime_boost: 500,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      expect(() => PriorityTimeSliceStrategySchema.parse(invalidStrategy)).toThrow();
    });
  });

  describe('Discriminated Union Strategy Schema', () => {
    test('should correctly discriminate between strategy types', () => {
      const strategies = [
        {
          name: 'priority-test',
          strategy_type: 'priority' as const,
          selector: { app: 'nginx' },
          time_slice_us: 0,
          vruntime_boost: 100,
          created_at: '2023-12-21T10:30:56.789Z'
        },
        {
          name: 'timeslice-test',
          strategy_type: 'time_slice' as const,
          selector: { app: 'postgres' },
          time_slice_us: 5000,
          vruntime_boost: 0,
          created_at: '2023-12-21T10:30:56.789Z'
        },
        {
          name: 'combined-test',
          strategy_type: 'priority_time_slice' as const,
          selector: { app: 'redis' },
          time_slice_us: 3000,
          vruntime_boost: 200,
          created_at: '2023-12-21T10:30:56.789Z'
        }
      ];

      strategies.forEach(strategy => {
        expect(() => SchedulingStrategySchema.parse(strategy)).not.toThrow();
      });
    });
  });

  describe('Create Strategy Request Schema', () => {
    test('should validate valid create strategy request', () => {
      const validRequest = {
        strategies: [
          {
            name: 'priority-web',
            strategy_type: 'priority' as const,
            selector: { app: 'nginx' },
            time_slice_us: 0,
            vruntime_boost: 100,
            created_at: '2023-12-21T10:30:56.789Z'
          }
        ]
      };

      expect(() => CreateStrategyRequestSchema.parse(validRequest)).not.toThrow();
    });

    test('should reject request with empty strategies array', () => {
      const invalidRequest = { strategies: [] };
      expect(() => CreateStrategyRequestSchema.parse(invalidRequest)).toThrow();
    });
  });

  describe('MCP Tool Input Schema', () => {
    test('should validate valid MCP tool input', () => {
      const validInputs = [
        { instruction: 'Set priority for pods with app=nginx' },
        { instruction: 'Set execution time 5ms for pods with tier=frontend' },
        { instruction: 'High priority and 10ms for database pods with app=postgres,environment=prod' }
      ];

      validInputs.forEach(input => {
        expect(() => McpToolInputSchema.parse(input)).not.toThrow();
      });
    });

    test('should reject invalid MCP tool input', () => {
      const invalidInputs = [
        { instruction: '' }, // Empty instruction
        { instruction: 'a'.repeat(1001) }, // Too long
        {}, // Missing instruction
        { instruction: null }, // Null instruction
        { instruction: 123 } // Non-string instruction
      ];

      invalidInputs.forEach(input => {
        expect(() => McpToolInputSchema.parse(input)).toThrow();
      });
    });
  });

  describe('Helper Functions', () => {
    describe('validateSchedulingStrategy', () => {
      test('should validate correct strategy', () => {
        const validStrategy = {
          name: 'test-strategy',
          strategy_type: 'priority',
          selector: { app: 'nginx' },
          time_slice_us: 0,
          vruntime_boost: 100,
          created_at: '2023-12-21T10:30:56.789Z'
        };

        expect(() => validateSchedulingStrategy(validStrategy)).not.toThrow();
      });

      test('should throw for invalid strategy', () => {
        const invalidStrategy = {
          name: '',
          strategy_type: 'invalid',
          selector: {},
          time_slice_us: -1,
          created_at: 'invalid-date'
        };

        expect(() => validateSchedulingStrategy(invalidStrategy)).toThrow();
      });
    });

    describe('safeValidate', () => {
      test('should return success for valid data', () => {
        const validData = { app: 'nginx' };
        const result = safeValidate(LabelSelectorMapSchema, validData);

        expect(result.success).toBe(true);
        if (result.success) {
          expect(result.data).toEqual(validData);
        }
      });

      test('should return error for invalid data', () => {
        const invalidData = { '': 'nginx' }; // Empty key
        const result = safeValidate(LabelSelectorMapSchema, invalidData);

        expect(result.success).toBe(false);
        if (!result.success) {
          expect(result.error).toBeDefined();
        }
      });
    });

    describe('formatValidationErrors', () => {
      test('should format validation errors correctly', () => {
        const invalidData = {
          name: '',
          strategy_type: 'invalid',
          selector: {},
          time_slice_us: -1,
          created_at: 'invalid'
        };

        try {
          SchedulingStrategySchema.parse(invalidData);
        } catch (error: any) {
          const formattedErrors = formatValidationErrors(error);
          expect(formattedErrors).toBeInstanceOf(Array);
          expect(formattedErrors.length).toBeGreaterThan(0);
          // Check that we get meaningful error messages
          const errorString = formattedErrors.join(' ');
          expect(errorString).toMatch(/strategy_type|name|time_slice_us|created_at/);
        }
      });
    });
  });

  describe('StrategyNameGenerator', () => {
    describe('generateTimestampName', () => {
      test('should generate name with timestamp format', () => {
        const name = StrategyNameGenerator.generateTimestampName();
        expect(name).toMatch(/^strategy-\d{13}$/);
      });

      test('should generate unique names', async () => {
        const name1 = StrategyNameGenerator.generateTimestampName();
        // Add small delay to ensure different timestamps
        await new Promise(resolve => setTimeout(resolve, 1));
        const name2 = StrategyNameGenerator.generateTimestampName();
        expect(name1).not.toBe(name2);
      });
    });

    describe('generateDescriptiveName', () => {
      test('should generate descriptive name from strategy type and labels', () => {
        const strategyType: StrategyTypeEnum = 'priority';
        const labels: LabelSelectorMap = { app: 'nginx', tier: 'web' };
        
        const name = StrategyNameGenerator.generateDescriptiveName(strategyType, labels);
        expect(name).toContain('priority');
        expect(name).toContain('app-nginx');
        expect(name).toContain('tier-web');
      });

      test('should handle single label', () => {
        const strategyType: StrategyTypeEnum = 'time_slice';
        const labels: LabelSelectorMap = { app: 'postgres' };
        
        const name = StrategyNameGenerator.generateDescriptiveName(strategyType, labels);
        expect(name).toContain('time_slice');
        expect(name).toContain('app-postgres');
      });
    });

    describe('isValidName', () => {
      test('should validate correct strategy names', () => {
        const validNames = [
          'strategy-123456789',
          'priority-web-nginx',
          'time_slice-db-postgres',
          'combined.strategy.prod'
        ];

        validNames.forEach(name => {
          expect(StrategyNameGenerator.isValidName(name)).toBe(true);
        });
      });

      test('should reject invalid strategy names', () => {
        const invalidNames = [
          '',
          'strategy with spaces',
          'strategy/invalid',
          'strategy-'.repeat(30) // Too long
        ];

        invalidNames.forEach(name => {
          expect(StrategyNameGenerator.isValidName(name)).toBe(false);
        });
      });
    });
  });

  describe('Schema Edge Cases', () => {
    test('should handle datetime validation', () => {
      const validDates = [
        '2023-12-21T10:30:56.789Z',
        '2023-01-01T00:00:00.000Z',
        '2023-12-31T23:59:59.999Z'
      ];

      const invalidDates = [
        '2023-12-21',
        '2023/12/21 10:30:56',
        'invalid-date',
        '2023-13-01T10:30:56.789Z', // Invalid month
        '2023-12-32T10:30:56.789Z'  // Invalid day
      ];

      validDates.forEach(date => {
        const strategy = {
          name: 'test',
          strategy_type: 'priority' as const,
          selector: { app: 'nginx' },
          time_slice_us: 0,
          vruntime_boost: 0,
          created_at: date
        };
        expect(() => SchedulingStrategySchema.parse(strategy)).not.toThrow();
      });

      invalidDates.forEach(date => {
        const strategy = {
          name: 'test',
          strategy_type: 'priority' as const,
          selector: { app: 'nginx' },
          time_slice_us: 0,
          vruntime_boost: 0,
          created_at: date
        };
        expect(() => SchedulingStrategySchema.parse(strategy)).toThrow();
      });
    });

    test('should handle empty selector validation', () => {
      const strategyWithEmptySelector = {
        name: 'test',
        strategy_type: 'priority' as const,
        selector: {}, // Empty selector
        time_slice_us: 0,
        vruntime_boost: 0,
        created_at: '2023-12-21T10:30:56.789Z'
      };

      // Empty selector should be allowed by LabelSelectorMapSchema
      expect(() => SchedulingStrategySchema.parse(strategyWithEmptySelector)).not.toThrow();
    });
  });
});