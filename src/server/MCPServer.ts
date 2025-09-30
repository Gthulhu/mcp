/**
 * Main MCP Server Implementation
 * 
 * This is the core MCP server that registers tools and handles requests
 * for the Gthulhu scheduling strategy management system.
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ErrorCode,
  ListToolsRequestSchema,
  McpError,
} from '@modelcontextprotocol/sdk/types.js';

import { LabelParserService } from '../services/LabelParserService';
import { TimeConverterService } from '../services/TimeConverterService';
import { StrategyBuilderService } from '../services/StrategyBuilderService';
import { GthulhuApiClient } from '../services/GthulhuApiClient';
import { LoggerService, LogContext, LogLevel } from '../services/LoggerService';
import { ErrorHandler, ValidationError, ApiError } from '../middleware/ErrorHandler';
import { McpToolInputSchema, CreateStrategyRequest } from '../models/SchedulingStrategy';

/**
 * Server configuration options
 */
export interface MCPServerConfig {
  /** Gthulhu API server URL */
  apiUrl: string;
  /** Authentication token for Gthulhu API (optional if using public key) */
  authToken?: string;
  /** Path to PEM public key; if provided, obtain token from API */
  publicKeyPath?: string;
  /** Enable debug logging */
  debug?: boolean;
  /** Request timeout in milliseconds */
  timeout?: number;
}
import { JwtAuthService } from '../services/JwtAuthService';

/**
 * MCP Server for Gthulhu Scheduling Strategy Management
 * 
 * Provides tools for creating and managing scheduling strategies
 * via natural language instructions that get converted to Gthulhu API calls.
 */
export class MCPServer {
  private server: Server;
  private apiClient: GthulhuApiClient;
  private config: MCPServerConfig;
  private logger: LoggerService;
  private errorHandler: ErrorHandler;

  constructor(config: MCPServerConfig) {
    if (!config || !config.apiUrl) {
      throw new Error('Invalid MCPServer configuration: apiUrl is required');
    }
    // Fallback to environment variables if fields are missing
    const env = process.env;
    this.config = {
      apiUrl: config.apiUrl || env.GTHULHU_API_URL || 'http://localhost:8080',
      authToken: config.authToken || env.GTHULHU_AUTH_TOKEN || env.GTHULHU_API_TOKEN,
      publicKeyPath: config.publicKeyPath || env.GTHULHU_MCP_PUBLIC_KEY || env.GTHULHU_PUBLIC_KEY,
      debug: config.debug ?? (/^(1|true|yes|on)$/i.test(env.GTHULHU_MCP_DEBUG || 'false')),
      timeout: config.timeout ?? (env.GTHULHU_API_TIMEOUT ? parseInt(env.GTHULHU_API_TIMEOUT, 10) : 30000),
    };
    
    // Initialize logger
    this.logger = LoggerService.initialize({
      level: (env.GTHULHU_LOG_LEVEL as LogLevel) || (this.config.debug ? LogLevel.DEBUG : LogLevel.INFO),
      service: env.GTHULHU_LOG_SERVICE || 'gthulhu-mcp-server',
      console: env.GTHULHU_LOG_CONSOLE ? /^(1|true|yes|on)$/i.test(env.GTHULHU_LOG_CONSOLE) : true,
      file: env.GTHULHU_LOG_FILE ? /^(1|true|yes|on)$/i.test(env.GTHULHU_LOG_FILE) : true,
      json: env.GTHULHU_LOG_JSON ? /^(1|true|yes|on)$/i.test(env.GTHULHU_LOG_JSON) : false,
      logDir: env.GTHULHU_LOG_DIR || 'logs',
      maxSize: env.GTHULHU_LOG_MAX_SIZE || '20MB',
      maxFiles: env.GTHULHU_LOG_MAX_FILES ? parseInt(env.GTHULHU_LOG_MAX_FILES, 10) : 5,
    });
    
    // Initialize error handler
    this.errorHandler = new ErrorHandler(this.logger);
    
    this.server = new Server(
      {
        name: 'gthulhu-mcp-server',
        version: '1.0.0',
      },
      {
        capabilities: {
          tools: {},
        },
      }
    );

    // Initialize API client
    // Initialize API client with either static token or JWT token provider
    const tokenProvider = this.config.publicKeyPath
      ? new JwtAuthService({ apiBaseURL: this.config.apiUrl, publicKeyPath: this.config.publicKeyPath })
      : undefined;

    if (!this.config.authToken && !tokenProvider) {
      throw new Error('Invalid MCPServer configuration: either authToken or publicKeyPath must be provided');
    }

    this.apiClient = new GthulhuApiClient({
      baseUrl: this.config.apiUrl,
      apiToken: this.config.authToken,
      tokenProvider,
      timeout: this.config.timeout || 30000,
      maxRetries: env.GTHULHU_API_MAX_RETRIES ? parseInt(env.GTHULHU_API_MAX_RETRIES, 10) : 3,
      retryDelay: env.GTHULHU_API_RETRY_DELAY ? parseInt(env.GTHULHU_API_RETRY_DELAY, 10) : 1000,
      enableLogging: env.GTHULHU_API_LOGGING ? /^(1|true|yes|on)$/i.test(env.GTHULHU_API_LOGGING) : (this.config.debug || false),
    });

    this.setupToolHandlers();
  }

  /**
   * Set up MCP tool handlers
   */
  private setupToolHandlers(): void {
    // Register list_tools handler
    this.server.setRequestHandler(ListToolsRequestSchema, async () => {
      return {
        tools: [
          {
            name: 'update_scheduling_strategy',
            description:
              'Create or update Kubernetes pod scheduling strategies via natural language. ' +
              'Supports: priority, execution time limits (time slice), and combined priority+time. ' +
              'Time units: ns, us/μs, ms, s. ' +
              'Optional process filter: use "processes name1, name2" or "command_regex: ^(?:name1|name2)$". ' +
              'Label syntax: "pods with key=value,key2=value2" or repeat "with" (e.g., "with key=value with key2=value2"). ' +
              'Examples: ' +
              '"Set priority for pods with app=nginx"; ' +
              '"Limit execution time to 5ms for pods with tier=frontend,app=web"; ' +
              '"Set priority and time slice 20000 for pods with app=ueransim-macvlan with pod-template-hash=6594f969f9 processes nr-ue, nr-gnb"' +
              '"Set high priority and limit to 2ms for pods with service=api command_regex: ^(?:worker|runner)$"',
            inputSchema: {
              type: 'object',
              properties: {
                instruction: {
                  type: 'string',
                  description:
                    'Natural language instruction describing the strategy. Include pod labels and either priority or a time limit. ' +
                    'Multiple labels: prefer comma-separated (key=value,key2=value2) or repeat "with" to avoid ambiguity. ' +
                    'To restrict to specific processes, add "processes name1, name2" or an explicit "command_regex: ^(?:name1|name2)$". ' +
                    'Time units supported: ns, us/μs, ms, s. ' +
                    'Examples: ' +
                    '"Set priority for pods with app=nginx"; ' +
                    '"Limit execution time to 5ms for pods with tier=frontend,app=web"; ' +
                    '"Set priority for pods with app=ueransim-macvlan with pod-template-hash=6594f969f9 processes nr-ue, nr-gnb"; ' +
                    '"Set high priority and limit to 2ms for pods with service=api command_regex: ^(?:worker|runner)$"',
                  minLength: 10,
                  maxLength: 500,
                },
              },
              required: ['instruction'],
              additionalProperties: false,
            },
          },
        ],
      };
    });

    // Register call_tool handler
    this.server.setRequestHandler(CallToolRequestSchema, async (request) => {
      const { name, arguments: args } = request.params;

      if (name !== 'update_scheduling_strategy') {
        throw new McpError(
          ErrorCode.MethodNotFound,
          `Unknown tool: ${name}`
        );
      }

      try {
        return await this.handleSchedulingStrategyUpdate(args);
      } catch (error) {
        if (error instanceof McpError) {
          throw error;
        }

        // Log the error for debugging
        if (this.config.debug) {
          console.error('Tool execution error:', error);
        }

        throw new McpError(
          ErrorCode.InternalError,
          `Failed to execute tool: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    });
  }

  /**
   * Handle scheduling strategy update tool calls
   */
  private async handleSchedulingStrategyUpdate(args: unknown) {
    const requestId = this.logger.generateRequestId();
    const context: LogContext = {
      requestId,
      component: 'MCPServer',
      operation: 'handleSchedulingStrategyUpdate',
    };

    const endTimer = this.logger.time('handleSchedulingStrategyUpdate', context);

    try {
      this.logger.info('Processing scheduling strategy update request', context);

      // Validate input
      const validationResult = McpToolInputSchema.safeParse(args);
      if (!validationResult.success) {
        const error = new ValidationError(
          `Invalid input: ${validationResult.error.errors.map((e: any) => e.message).join(', ')}`,
          'instruction',
          args,
          context
        );
        this.errorHandler.handle(error, context);
        throw new McpError(ErrorCode.InvalidParams, error.message);
      }

      const { instruction } = validationResult.data;
      this.logger.debug(`Processing instruction: "${instruction}"`, context);

      // Use StrategyBuilderService to build strategy from instruction
      const buildResult = this.errorHandler.handleSync(
        () => StrategyBuilderService.buildStrategy(instruction),
        context
      );

      // First fetch existing strategies (GET) and merge
      const existing = await this.errorHandler.handleAsync(
        async () => {
          const start = Date.now();
          const list = await this.apiClient.listStrategies();
          const duration = Date.now() - start;
          this.logger.logApiCall('GET', '/api/v1/scheduling/strategies', 200, duration, context);
          return list;
        },
        context
      );

      const merged = this.mergeStrategies(existing, [buildResult.strategy]);

      this.logger.logStrategyOperation(
        'create',
        buildResult.strategyType,
        buildResult.labelsText,
        true,
        context
      );

      // Call Gthulhu API with error handling
      const response = await this.errorHandler.handleAsync(
        async () => {
          const startTime = Date.now();
          const result = await this.apiClient.createStrategies(merged);
          const duration = Date.now() - startTime;
          
          this.logger.logApiCall('POST', '/api/v1/scheduling/strategies', 200, duration, context);
          return result;
        },
        context
      );

      // Format success response using buildResult data
      const labelsText = buildResult.labelsText;
      let strategyDescription = '';
      
      if (buildResult.strategyType === 'priority') {
        strategyDescription = 'Priority: true';
      } else if (buildResult.strategyType === 'time_slice') {
        const timeUs = buildResult.strategy.time_slice_us;
        strategyDescription = `Time slice: ${this.formatMicroseconds(timeUs)} us`;
      } else if (buildResult.strategyType === 'priority_time_slice') {
        const timeUs = buildResult.strategy.time_slice_us;
        strategyDescription = `Priority: true, Time slice: ${this.formatMicroseconds(timeUs)} us`;
      }

      this.logger.info('Successfully created scheduling strategy', {
        ...context,
        strategyName: buildResult.strategy.name,
        labelsText: buildResult.labelsText,
        strategyType: buildResult.strategyType,
      });

      endTimer();

      return {
        content: [
          {
            type: 'text',
            text: `✅ Successfully updated scheduling strategy\n\n` +
                  `**Pod Labels:** ${labelsText}\n` +
                  `**Strategy:** ${strategyDescription}\n` +
                  `**Strategy Name:** ${buildResult.strategy.name}\n\n` +
                  `The scheduling strategy has been applied to the Gthulhu scheduler and will affect pods matching the specified labels.`,
          },
        ],
      };

    } catch (error) {
      endTimer();

      // Handle MCP errors (already processed)
      if (error instanceof McpError) {
        throw error;
      }

      // Handle structured errors
      const structuredError = this.errorHandler.handle(error as Error, context);
      
      this.logger.logStrategyOperation(
        'create',
        'unknown',
        'unknown',
        false,
        { ...context, error: structuredError.message }
      );

      // Convert to MCP error
      const mcpErrorCode = this.getMcpErrorCode(structuredError);
      throw new McpError(mcpErrorCode, structuredError.message);
    }
  }

  /**
   * Merge new strategies into existing list, replacing any with same identity.
   * Identity is based on strategy_type and exact selector key-value pairs.
   */
  private mergeStrategies(existing: any[], incoming: any[]): any[] {
    const byKey = new Map<string, any>();

    const identity = (s: any): string => {
      const sel = s.selector || {};
      const selPairs = Object.keys(sel)
        .sort()
        .map(k => `${k}=${sel[k]}`)
        .join(',');
      const cmd = s.command_regex ? `|cmd=${s.command_regex}` : '';
      return `${s.strategy_type}|${selPairs}${cmd}`;
    };

    for (const s of existing || []) {
      try {
        byKey.set(identity(s), s);
      } catch (_) {
        // ignore malformed entry
      }
    }
    for (const s of incoming || []) {
      try {
        byKey.set(identity(s), s); // replace or add
      } catch (_) {
        // ignore malformed entry
      }
    }

    return Array.from(byKey.values());
  }

  /**
   * Parse instruction to determine strategy type and parameters
   */
  private parseStrategyFromInstruction(instruction: string): {
    type: 'priority' | 'time_slice' | 'priority_time_slice';
    parameters: Record<string, any>;
  } {
    const lowerInstruction = instruction.toLowerCase();
    
    // Check for time-related keywords
    const timePattern = /(?:limit|set|execution|time|timeout|duration).*?(\d+(?:\.\d+)?)\s*(ns|us|μs|ms|s|nanoseconds?|microseconds?|milliseconds?|seconds?|nsecs?|usecs?|msecs?|secs?)/i;
    const timeMatch = instruction.match(timePattern);
    
    // Check for priority-related keywords
    const hasPriority = /(?:priority|prioritize|urgent|high.?priority|boost|important)/i.test(instruction);
    
    if (timeMatch && hasPriority) {
      // Combined strategy
      const timeString = `${timeMatch[1]}${timeMatch[2]}`;
      const microseconds = TimeConverterService.convertToMicroseconds(timeString);
      return {
        type: 'priority_time_slice' as const,
        parameters: {
          time_slice_us: microseconds,
          vruntime_boost: 0,
        },
      };
    } else if (timeMatch) {
      // Time slice only
      const timeString = `${timeMatch[1]}${timeMatch[2]}`;
      const microseconds = TimeConverterService.convertToMicroseconds(timeString);
      return {
        type: 'time_slice' as const,
        parameters: {
          time_slice_us: microseconds,
          vruntime_boost: 0,
        },
      };
    } else if (hasPriority) {
      // Priority only
      return {
        type: 'priority' as const,
        parameters: {
          time_slice_us: 0,
          vruntime_boost: 0,
        },
      };
    } else {
      throw new McpError(
        ErrorCode.InvalidParams,
        'Could not determine strategy type from instruction. Please specify either priority (e.g., "set priority") or execution time (e.g., "limit execution time to 5ms")'
      );
    }
  }

  /**
   * Generate a descriptive name for the strategy
   */
  private generateStrategyName(
    labels: Array<{ key: string; value: string }>,
    strategyInfo: { type: string; parameters: Record<string, any> }
  ): string {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const labelsStr = labels.map(l => `${l.key}-${l.value}`).join('_');
    
    let strategyPrefix = '';
    if (strategyInfo.type === 'priority') {
      strategyPrefix = 'priority';
    } else if (strategyInfo.type === 'time_slice') {
      strategyPrefix = 'timeslice';
    } else if (strategyInfo.type === 'combined_priority_time_slice') {
      strategyPrefix = 'combined';
    }
    
    return `${strategyPrefix}_${labelsStr}_${timestamp}`;
  }

  /**
   * Format nanoseconds for display
   */
  private formatNanoseconds(nanoseconds: number): string {
    return nanoseconds.toLocaleString();
  }

  /**
   * Format microseconds for display
   */
  private formatMicroseconds(microseconds: number): string {
    return microseconds.toLocaleString();
  }

  /**
   * Start the MCP server
   */
  public async start(): Promise<void> {
    const transport = new StdioServerTransport();
    await this.server.connect(transport);
    
    if (this.config.debug) {
      console.error('Gthulhu MCP Server started successfully');
    }
  }

  /**
   * Stop the MCP server
   */
  public async stop(): Promise<void> {
    await this.server.close();
  }

  /**
   * Get server instance for testing
   */
  public getServer(): Server {
    return this.server;
  }

  /**
   * Get API client for testing
   */
  public getAPIClient(): GthulhuApiClient {
    return this.apiClient;
  }

  /**
   * Map structured errors to MCP error codes
   */
  private getMcpErrorCode(error: any): ErrorCode {
    if (error.category === 'validation') {
      return ErrorCode.InvalidParams;
    }
    if (error.category === 'auth') {
      return ErrorCode.InvalidParams;
    }
    if (error.category === 'network' || error.category === 'timeout') {
      return ErrorCode.InternalError;
    }
    return ErrorCode.InternalError;
  }
}

/**
 * Create and configure MCP server instance
 */
export function createMCPServer(config: MCPServerConfig): MCPServer {
  return new MCPServer(config);
}