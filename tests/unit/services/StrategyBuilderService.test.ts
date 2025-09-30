import { describe, test, expect } from '@jest/globals';
import { StrategyBuilderService, ParsedStrategyInfo, StrategyBuildResult } from '../../../src/services/StrategyBuilderService';
import { SchedulingStrategy } from '../../../src/models/SchedulingStrategy';

describe('Strategy Builder Service', () => {
  describe('buildStrategy', () => {
    test('should build priority strategy from instruction', () => {
      const instruction = 'Set high priority for pods with app=nginx';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result).toMatchObject({
        strategy: {
          strategy_type: 'priority',
          selector: { app: 'nginx' },
          time_slice_us: 0,
          vruntime_boost: 0,
        },
        labelsText: 'app=nginx',
        strategyType: 'priority',
      });
      
      expect(result.strategy.name).toMatch(/^priority-app-nginx-\d+$/);
      expect(result.strategy.created_at).toBeDefined();
      expect(result.timeString).toBeUndefined();
    });

    test('should build time slice strategy from instruction', () => {
      const instruction = 'Limit execution time to 5ms for pods with tier=frontend,app=web';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result).toMatchObject({
        strategy: {
          strategy_type: 'time_slice',
          selector: { tier: 'frontend', app: 'web' },
          time_slice_us: 5000, // 5ms in microseconds
          vruntime_boost: 0,
        },
        labelsText: 'tier=frontend,app=web',
        strategyType: 'time_slice',
        timeString: '5ms',
      });
      
      expect(result.strategy.name).toMatch(/^time_slice-tier-frontend-app-web-\d+$/);
    });

    test('should build combined priority and time slice strategy', () => {
      const instruction = 'Set high priority and limit to 2ms for pods with service=api';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result).toMatchObject({
        strategy: {
          strategy_type: 'priority_time_slice',
          selector: { service: 'api' },
          time_slice_us: 2000, // 2ms in microseconds
          vruntime_boost: 0,
        },
        labelsText: 'service=api',
        strategyType: 'priority_time_slice',
        timeString: '2ms',
      });
    });

    test('should handle complex label combinations', () => {
      const instruction = 'Prioritize pods with namespace=production,tier=backend,version=v1.2.3';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result.strategy.selector).toEqual({
        namespace: 'production',
        tier: 'backend',
        version: 'v1.2.3',
      });
      expect(result.labelsText).toBe('namespace=production,tier=backend,version=v1.2.3');
    });

    test('should throw error for instruction without labels', () => {
      const instruction = 'Set high priority for pods';
      
      expect(() => StrategyBuilderService.buildStrategy(instruction))
        .toThrow('No labels found in instruction');
    });

    test('should throw error for empty instruction', () => {
      expect(() => StrategyBuilderService.buildStrategy(''))
        .toThrow('Instruction cannot be empty');
      
      expect(() => StrategyBuilderService.buildStrategy('   '))
        .toThrow('Instruction cannot be empty');
    });

    test('should default to priority strategy when no time pattern matches', () => {
      const instruction = 'Set pods with app=test to special mode';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result.strategyType).toBe('priority');
      expect(result.strategy.time_slice_us).toBe(0);
    });
  });

  describe('buildStrategies', () => {
    test('should build multiple strategies from instruction array', () => {
      const instructions = [
        'Set high priority for pods with app=nginx',
        'Limit execution time to 10ms for pods with tier=database',
      ];
      
      const results = StrategyBuilderService.buildStrategies(instructions);
      
      expect(results).toHaveLength(2);
      expect(results[0].strategyType).toBe('priority');
      expect(results[1].strategyType).toBe('time_slice');
      expect(results[1].strategy.time_slice_us).toBe(10000);
    });

    test('should throw error for empty instructions array', () => {
      expect(() => StrategyBuilderService.buildStrategies([]))
        .toThrow('Instructions array cannot be empty');
      
      expect(() => StrategyBuilderService.buildStrategies(null as any))
        .toThrow('Instructions array cannot be empty');
    });
  });

  describe('buildApiRequest', () => {
    test('should create single strategy API request', () => {
      const instruction = 'Set priority for pods with app=redis';
      
      const apiRequest = StrategyBuilderService.buildApiRequest(instruction);
      
      expect(apiRequest).toHaveLength(1);
      expect(apiRequest[0]).toMatchObject({
        strategy_type: 'priority',
        selector: { app: 'redis' },
        time_slice_us: 0,
        vruntime_boost: 0,
      });
    });
  });

  describe('buildMultiApiRequest', () => {
    test('should create multi-strategy API request', () => {
      const instructions = [
        'Prioritize pods with app=frontend',
        'Limit pods with app=worker to 50ms',
      ];
      
      const apiRequest = StrategyBuilderService.buildMultiApiRequest(instructions);
      
      expect(apiRequest).toHaveLength(2);
      expect(apiRequest[0].strategy_type).toBe('priority');
      expect(apiRequest[1].strategy_type).toBe('time_slice');
      expect(apiRequest[1].time_slice_us).toBe(50000);
    });
  });

  describe('validateInstruction', () => {
    test('should validate correct instructions', () => {
      expect(StrategyBuilderService.validateInstruction('Set priority for pods with app=test'))
        .toBe(true);
      
      expect(StrategyBuilderService.validateInstruction('Limit to 5ms for pods with tier=web'))
        .toBe(true);
    });

    test('should throw error for invalid instructions', () => {
      expect(() => StrategyBuilderService.validateInstruction('Set priority for pods'))
        .toThrow('Invalid instruction');
      
      expect(() => StrategyBuilderService.validateInstruction(''))
        .toThrow('Invalid instruction');
    });
  });

  describe('analyzeInstruction', () => {
    test('should analyze priority instruction', () => {
      const instruction = 'Set high priority for pods with app=nginx,tier=frontend';
      
      const analysis = StrategyBuilderService.analyzeInstruction(instruction);
      
      expect(analysis).toMatchObject({
        hasLabels: true,
        labelCount: 2,
        hasTimeLimit: false,
        hasPriority: true,
        strategyType: 'priority',
        timeString: undefined,
      });
    });

    test('should analyze time slice instruction', () => {
      const instruction = 'Limit execution time to 15ms for pods with database=postgres';
      
      const analysis = StrategyBuilderService.analyzeInstruction(instruction);
      
      expect(analysis).toMatchObject({
        hasLabels: true,
        labelCount: 1,
        hasTimeLimit: true,
        hasPriority: false,
        strategyType: 'time_slice',
        timeString: '15ms',
      });
    });

    test('should analyze combined instruction', () => {
      const instruction = 'Set high priority and 8ms limit for pods with service=api,version=v2';
      
      const analysis = StrategyBuilderService.analyzeInstruction(instruction);
      
      expect(analysis).toMatchObject({
        hasLabels: true,
        labelCount: 2,
        hasTimeLimit: true,
        hasPriority: true,
        strategyType: 'priority_time_slice',
        timeString: '8ms',
      });
    });

    test('should throw error for invalid instruction', () => {
      expect(() => StrategyBuilderService.analyzeInstruction('Invalid instruction'))
        .toThrow('Cannot analyze instruction');
    });
  });

  describe('Strategy Type Detection', () => {
    test('should detect priority keywords', () => {
      const priorityInstructions = [
        'Set high priority for pods with app=test',
        'Prioritize pods with tier=frontend',
        'Mark as urgent pods with service=critical',
        'Boost priority for pods with role=master',
        'Important pods with env=production',
      ];

      priorityInstructions.forEach(instruction => {
        const result = StrategyBuilderService.buildStrategy(instruction);
        expect(['priority', 'priority_time_slice']).toContain(result.strategyType);
      });
    });

    test('should detect time limit keywords', () => {
      const timeInstructions = [
        'Limit execution time to 10ms for pods with app=test',
        'Set timeout to 5s for pods with tier=worker',
        'Duration of 100ms for pods with type=batch',
        'Execution limit 50ms for pods with queue=high',
      ];

      timeInstructions.forEach(instruction => {
        const result = StrategyBuilderService.buildStrategy(instruction);
        expect(['time_slice', 'priority_time_slice']).toContain(result.strategyType);
      });
    });

    test('should handle different time units', () => {
      const timeUnits = [
        { instruction: 'Limit to 1000ns for pods with app=test', expected: 1 },
        { instruction: 'Limit to 500us for pods with app=test', expected: 500 },
        { instruction: 'Limit to 10ms for pods with app=test', expected: 10000 },
        { instruction: 'Limit to 2s for pods with app=test', expected: 2000000 },
      ];

      timeUnits.forEach(({ instruction, expected }) => {
        const result = StrategyBuilderService.buildStrategy(instruction);
        expect(result.strategy.time_slice_us).toBe(expected);
      });
    });
  });

  describe('Edge Cases', () => {
    test('should handle whitespace in instructions', () => {
      const instruction = '  Set   priority   for   pods   with   app=nginx  ';
      
      const result = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result.strategy.selector).toEqual({ app: 'nginx' });
      expect(result.strategyType).toBe('priority');
    });

    test('should handle case variations', () => {
      const instructions = [
        'SET HIGH PRIORITY FOR PODS WITH APP=NGINX',
        'set high priority for pods with app=nginx',
        'Set High Priority For Pods With App=nginx',
      ];

      instructions.forEach(instruction => {
        const result = StrategyBuilderService.buildStrategy(instruction);
        expect(result.strategyType).toBe('priority');
        // Labels preserve case from the instruction
        const keys = Object.keys(result.strategy.selector);
        expect(keys).toHaveLength(1);
        // The key could be 'APP', 'app', or 'App' depending on the instruction
        expect(['APP', 'app', 'App']).toContain(keys[0]);
      });
    });

    test('should generate unique strategy names', async () => {
      const instruction = 'Set priority for pods with app=test';
      
      const result1 = StrategyBuilderService.buildStrategy(instruction);
      // Small delay to ensure different timestamp
      await new Promise(resolve => setTimeout(resolve, 2));
      const result2 = StrategyBuilderService.buildStrategy(instruction);
      
      expect(result1.strategy.name).not.toBe(result2.strategy.name);
    });

    test('should validate generated strategies', () => {
      const instructions = [
        'Priority for pods with app=nginx',
        'Limit 5ms for pods with tier=web',
        'High priority and 10ms for pods with service=api',
      ];

      instructions.forEach(instruction => {
        // Should not throw validation errors
        expect(() => StrategyBuilderService.buildStrategy(instruction)).not.toThrow();
      });
    });
  });
});