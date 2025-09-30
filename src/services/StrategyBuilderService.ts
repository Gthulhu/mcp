/**
 * Strategy Builder Service
 * 
 * Combines label parsing and time conversion to create structured
 * Gthulhu API payloads from natural language instructions.
 */

import { 
  SchedulingStrategy,
  CreateStrategyRequest,
  validateSchedulingStrategy,
  StrategyNameGenerator
} from '../models/SchedulingStrategy';
import { LabelParserService } from './LabelParserService';
import { TimeConverterService } from './TimeConverterService';

/**
 * Parsed strategy information extracted from natural language
 */
export interface ParsedStrategyInfo {
  /** Strategy type determined from instruction */
  type: 'priority' | 'time_slice' | 'priority_time_slice';
  /** Strategy parameters based on type */
  parameters: {
    time_slice_us: number;
    vruntime_boost: number;
  };
  /** Time string if found in instruction */
  timeString?: string;
  /** Whether priority was detected */
  hasPriority: boolean;
  /** Optional command regex extracted from instruction */
  commandRegex?: string;
}

/**
 * Strategy build result
 */
export interface StrategyBuildResult {
  /** Built scheduling strategy */
  strategy: SchedulingStrategy;
  /** Human-readable labels text */
  labelsText: string;
  /** Strategy type for response formatting */
  strategyType: 'priority' | 'time_slice' | 'priority_time_slice';
  /** Time string if applicable */
  timeString?: string;
  /** Optional command regex */
  commandRegex?: string;
}

/**
 * Strategy Builder Service
 * 
 * Orchestrates the conversion of natural language instructions into
 * structured Gthulhu API payloads by combining:
 * - Label parsing for pod selectors
 * - Time conversion for execution limits
 * - Strategy type detection and parameter building
 */
export class StrategyBuilderService {
  /**
   * Build a complete scheduling strategy from natural language instruction
   * 
   * @param instruction - Natural language instruction
   * @returns Built strategy with metadata
   * @throws Error if instruction cannot be parsed or is invalid
   */
  public static buildStrategy(instruction: string): StrategyBuildResult {
    // Validate input
    if (!instruction || instruction.trim().length === 0) {
      throw new Error('Instruction cannot be empty');
    }

    // Parse labels from instruction
    const parsedLabelMap = LabelParserService.extractLabelMap(instruction);
    const parsedLabels = Object.entries(parsedLabelMap).map(([key, value]) => ({ key, value }));
    
    if (parsedLabels.length === 0) {
      throw new Error(
        'No valid pod labels found in instruction. Please include labels like "app=nginx" or "tier=frontend,app=web"'
      );
    }

    // Parse strategy type and parameters
  const strategyInfo = this.parseStrategyFromInstruction(instruction);
    
    // Build selector object
    const selector = parsedLabels.reduce((acc: Record<string, string>, label) => {
      acc[label.key] = label.value;
      return acc;
    }, {});

    // Generate strategy name
    const strategyName = StrategyNameGenerator.generateDescriptiveName(
      strategyInfo.type,
      selector // selector is already Record<string, string>
    );

    // Build base strategy
    const baseStrategy: any = {
      name: strategyName,
      selector,
      created_at: new Date().toISOString(),
    };

    // Attach optional command_regex if present
    if (strategyInfo.commandRegex) {
      baseStrategy.command_regex = strategyInfo.commandRegex;
    }

    // Build strategy based on type
    let strategy: SchedulingStrategy;
    
    if (strategyInfo.type === 'priority') {
      strategy = {
        ...baseStrategy,
        strategy_type: 'priority' as const,
        time_slice_us: 0,
        vruntime_boost: strategyInfo.parameters.vruntime_boost,
      };
    } else if (strategyInfo.type === 'time_slice') {
      strategy = {
        ...baseStrategy,
        strategy_type: 'time_slice' as const,
        time_slice_us: strategyInfo.parameters.time_slice_us,
        vruntime_boost: 0, // time_slice strategy requires literal 0
      };
    } else { // priority_time_slice
      strategy = {
        ...baseStrategy,
        strategy_type: 'priority_time_slice' as const,
        time_slice_us: strategyInfo.parameters.time_slice_us,
        vruntime_boost: strategyInfo.parameters.vruntime_boost,
      };
    }

    // Validate the built strategy
    validateSchedulingStrategy(strategy);

    // Format labels text for response
    const labelsText = parsedLabels.map(l => `${l.key}=${l.value}`).join(',');

    return {
      strategy,
      labelsText,
      strategyType: strategyInfo.type,
      timeString: strategyInfo.timeString,
      commandRegex: strategyInfo.commandRegex,
    };
  }

  /**
   * Build multiple strategies from an array of instructions
   * 
   * @param instructions - Array of natural language instructions
   * @returns Array of built strategies
   */
  public static buildStrategies(instructions: string[]): StrategyBuildResult[] {
    if (!instructions || instructions.length === 0) {
      throw new Error('Instructions array cannot be empty');
    }

    return instructions.map(instruction => this.buildStrategy(instruction));
  }

  /**
   * Create a Gthulhu API request from natural language instruction
   * 
   * @param instruction - Natural language instruction
   * @returns API request payload
   */
  public static buildApiRequest(instruction: string): SchedulingStrategy[] {
    const result = this.buildStrategy(instruction);
    return [result.strategy];
  }

  /**
   * Create a Gthulhu API request from multiple instructions
   * 
   * @param instructions - Array of natural language instructions
   * @returns API request payload with multiple strategies
   */
  public static buildMultiApiRequest(instructions: string[]): SchedulingStrategy[] {
    const results = this.buildStrategies(instructions);
    return results.map(result => result.strategy);
  }

  /**
   * Parse strategy type and parameters from instruction text
   * 
   * @private
   * @param instruction - Natural language instruction
   * @returns Parsed strategy information
   */
  private static parseStrategyFromInstruction(instruction: string): ParsedStrategyInfo {
    const lowerInstruction = instruction.toLowerCase();
    
    // Check for time-related keywords and extract time value
    const timePattern = /(?:limit|set|execution|time|timeout|duration).*?(\d+(?:\.\d+)?)\s*(ns|us|μs|ms|s|nanoseconds?|microseconds?|milliseconds?|seconds?|nsecs?|usecs?|msecs?|secs?)/i;
    const timeMatch = instruction.match(timePattern);
    
    // Check for priority-related keywords
    const hasPriority = /(?:priority|prioritize|urgent|high.?priority|boost|important)/i.test(instruction);
    
    let timeString: string | undefined;
    let microseconds = 0;
    
    if (timeMatch) {
      timeString = `${timeMatch[1]}${timeMatch[2]}`;
      try {
        microseconds = TimeConverterService.convertToMicroseconds(timeString);
      } catch (error) {
        throw new Error(`Invalid time format "${timeString}": ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    }

    // Extract process/command filters
    // Supported patterns:
    // - "process nr-ue,nr-gnb" or "processes nr-ue, nr-gnb"
    // - "commands nr-ue|nr-gnb" or explicit "command_regex: ..."
    let commandRegex: string | undefined;
    const explicitRegexMatch = instruction.match(/command[_\s-]?regex\s*[:=]\s*([^\s].*)/i);
    if (explicitRegexMatch) {
      commandRegex = explicitRegexMatch[1].trim();
    } else {
      const procListMatch = instruction.match(/\bprocess(?:es)?\b\s+([A-Za-z0-9_.\-]+(?:\s*,\s*[A-Za-z0-9_.\-]+)*)/i);
      if (procListMatch) {
        const list = procListMatch[1]
          .split(/\s*,\s*/)
          .map(s => s.trim())
          .filter(Boolean);
        if (list.length > 0) {
          // Build simple alternation regex, anchor to full command name
          const escaped = list.map(s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
          commandRegex = `^(?:${escaped.join('|')})$`;
        }
      }
    }

    // Determine strategy type based on what was found
    if (timeMatch && hasPriority) {
      // Combined strategy: both time limit and priority
      return {
        type: 'priority_time_slice' as const,
        parameters: {
          time_slice_us: microseconds,
          vruntime_boost: 0, // Default boost for priority
        },
        timeString,
        hasPriority: true,
        commandRegex,
      };
    } else if (timeMatch) {
      // Time slice only
      return {
        type: 'time_slice' as const,
        parameters: {
          time_slice_us: microseconds,
          vruntime_boost: 0, // No priority boost for time-only strategy
        },
        timeString,
        hasPriority: false,
        commandRegex,
      };
    } else if (hasPriority) {
      // Priority only
      return {
        type: 'priority' as const,
        parameters: {
          time_slice_us: 0, // No time limit for priority-only strategy
          vruntime_boost: 0, // Default boost value
        },
        hasPriority: true,
        commandRegex,
      };
    } else {
      // Default to priority if no specific strategy is detected
      return {
        type: 'priority' as const,
        parameters: {
          time_slice_us: 0,
          vruntime_boost: 0,
        },
        hasPriority: false,
        commandRegex,
      };
    }
  }

  /**
   * Validate that an instruction can be parsed successfully
   * 
   * @param instruction - Natural language instruction to validate
   * @returns True if instruction can be parsed, throws error otherwise
   */
  public static validateInstruction(instruction: string): boolean {
    try {
      this.buildStrategy(instruction);
      return true;
    } catch (error) {
      throw new Error(`Invalid instruction: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Extract strategy summary information for logging/debugging
   * 
   * @param instruction - Natural language instruction
   * @returns Summary of what would be built
   */
  public static analyzeInstruction(instruction: string): {
    hasLabels: boolean;
    labelCount: number;
    hasTimeLimit: boolean;
    hasPriority: boolean;
    strategyType: 'priority' | 'time_slice' | 'priority_time_slice';
    timeString?: string;
  } {
    try {
      const labelMap = LabelParserService.extractLabelMap(instruction);
      const labels = Object.entries(labelMap);
      const strategyInfo = this.parseStrategyFromInstruction(instruction);

      return {
        hasLabels: labels.length > 0,
        labelCount: labels.length,
        hasTimeLimit: strategyInfo.timeString !== undefined,
        hasPriority: strategyInfo.hasPriority,
        strategyType: strategyInfo.type,
        timeString: strategyInfo.timeString,
      };
    } catch (error) {
      throw new Error(`Cannot analyze instruction: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
}