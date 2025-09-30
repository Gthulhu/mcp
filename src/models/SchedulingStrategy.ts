/**
 * SchedulingStrategy Model with Zod Validation Schemas
 * 
 * This module defines the core data models for scheduling strategies
 * with comprehensive validation using Zod schemas.
 */

import { z } from 'zod';

// =============================================================================
// Kubernetes Label Selector Schema
// =============================================================================

/**
 * Schema for a single Kubernetes label selector
 * Validates label key-value pairs according to Kubernetes naming conventions
 */
export const LabelSelectorSchema = z.object({
  key: z
    .string()
    .min(1, 'Label key cannot be empty')
    .max(253, 'Label key cannot exceed 253 characters')
    .regex(
      /^([a-z0-9A-Z]([a-z0-9A-Z\-_.]*[a-z0-9A-Z])?\/)?[a-z0-9A-Z]([a-z0-9A-Z\-_]*[a-z0-9A-Z])?$/,
      'Label key must follow Kubernetes naming conventions'
    ),
  value: z
    .string()
    .max(63, 'Label value cannot exceed 63 characters')
    .regex(
      /^[a-z0-9A-Z]([a-z0-9A-Z\-_.]*[a-z0-9A-Z])?$/,
      'Label value must follow Kubernetes naming conventions'
    )
});

/**
 * Schema for multiple label selectors
 */
export const LabelSelectorsSchema = z.array(LabelSelectorSchema).min(1, 'At least one label selector is required');

/**
 * Schema for label selector map (key-value pairs)
 */
export const LabelSelectorMapSchema = z.record(z.string().min(1), z.string());

// =============================================================================
// Strategy Type Enums and Schemas
// =============================================================================

/**
 * Supported scheduling strategy types
 */
export const StrategyType = z.enum(['priority', 'time_slice', 'priority_time_slice']);

/**
 * Priority levels for scheduling
 */
export const PriorityLevel = z.enum(['low', 'medium', 'high', 'critical']);

// =============================================================================
// Time Unit Validation
// =============================================================================

/**
 * Schema for time values in microseconds
 * Must be non-negative integer
 */
export const MicrosecondsSchema = z
  .number()
  .int('Time must be an integer')
  .min(0, 'Time cannot be negative')
  .max(Number.MAX_SAFE_INTEGER, 'Time value too large');

/**
 * Schema for vruntime boost values
 * Can be negative (penalty) or positive (boost)
 */
export const VruntimeBoostSchema = z
  .number()
  .int('Vruntime boost must be an integer')
  .min(-1000000, 'Vruntime boost too negative')
  .max(1000000, 'Vruntime boost too large');

// =============================================================================
// Core Strategy Schemas
// =============================================================================

/**
 * Base schema for all scheduling strategies
 */
export const BaseStrategySchema = z.object({
  name: z
    .string()
    .min(1, 'Strategy name cannot be empty')
    .max(128, 'Strategy name cannot exceed 128 characters')
    .regex(/^[a-zA-Z0-9\-_.]+$/, 'Strategy name must contain only alphanumeric characters, hyphens, underscores, and dots'),
  strategy_type: StrategyType,
  selector: LabelSelectorMapSchema,
  // Optional process command regex to further filter targeted processes within matched pods
  // Example: "nr-ue|nr-gnb" or "^ping$"
  command_regex: z
    .string()
    .min(1, 'command_regex cannot be empty')
    .max(256, 'command_regex too long')
    .optional(),
  created_at: z.string().datetime('Invalid ISO 8601 datetime format'),
  updated_at: z.string().datetime('Invalid ISO 8601 datetime format').optional()
});

/**
 * Priority strategy schema
 */
export const PriorityStrategySchema = BaseStrategySchema.extend({
  strategy_type: z.literal('priority'),
  time_slice_us: z.literal(0),
  vruntime_boost: VruntimeBoostSchema
});

/**
 * Time slice strategy schema
 */
export const TimeSliceStrategySchema = BaseStrategySchema.extend({
  strategy_type: z.literal('time_slice'),
  time_slice_us: MicrosecondsSchema.min(1, 'Time slice must be greater than 0'),
  vruntime_boost: z.literal(0)
});

/**
 * Combined priority and time slice strategy schema
 */
export const PriorityTimeSliceStrategySchema = BaseStrategySchema.extend({
  strategy_type: z.literal('priority_time_slice'),
  time_slice_us: MicrosecondsSchema.min(1, 'Time slice must be greater than 0'),
  vruntime_boost: VruntimeBoostSchema
});

/**
 * Union schema for all strategy types
 */
export const SchedulingStrategySchema = z.discriminatedUnion('strategy_type', [
  PriorityStrategySchema,
  TimeSliceStrategySchema,
  PriorityTimeSliceStrategySchema
]);

// =============================================================================
// Request/Response Schemas
// =============================================================================

/**
 * Schema for creating a new scheduling strategy (request)
 */
export const CreateStrategyRequestSchema = z.object({
  strategies: z.array(SchedulingStrategySchema).min(1, 'At least one strategy is required')
});

/**
 * Schema for strategy with ID (used in responses)
 */
export const StrategyWithIdSchema = z.discriminatedUnion('strategy_type', [
  PriorityStrategySchema.extend({
    id: z.string().uuid('Strategy ID must be a valid UUID')
  }),
  TimeSliceStrategySchema.extend({
    id: z.string().uuid('Strategy ID must be a valid UUID')
  }),
  PriorityTimeSliceStrategySchema.extend({
    id: z.string().uuid('Strategy ID must be a valid UUID')
  })
]);

/**
 * Schema for strategy creation response
 */
export const CreateStrategyResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  timestamp: z.string().datetime(),
  strategies: z.array(StrategyWithIdSchema).optional()
});

/**
 * Go API: scheduling strategy item schema (server-facing shape)
 * Matches the provided Go struct JSON fields
 */
export const GoSchedulingStrategySchema = z.object({
  priority: z.boolean().optional(),
  execution_time: z.number().int().nonnegative().optional(), // nanoseconds
  pid: z.number().int().optional(),
  selectors: z
    .array(
      z.object({
        key: z.string().min(1),
        value: z.string().min(1)
      })
    )
    .optional(),
  command_regex: z.string().min(1).optional()
});

/**
 * Go API: response schema (SchedulingStrategiesResponse)
 */
export const GoSchedulingStrategiesResponseSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  timestamp: z.string(),
  scheduling: z.array(GoSchedulingStrategySchema)
});

/**
 * Schema for error responses
 */
export const ErrorResponseSchema = z.object({
  success: z.literal(false),
  message: z.string(),
  timestamp: z.string().datetime(),
  error: z.object({
    code: z.string(),
    details: z.any().optional()
  }).optional()
});

// =============================================================================
// List Strategies (GET) Response Schema
// =============================================================================

/**
 * Some API implementations may return either `{ strategies: [...] }` or a raw array `[...]`.
 * This union schema tolerates both and we can normalize at call sites.
 */
export const ListStrategiesResponseSchema = z.union([
  z.object({
    strategies: z.array(SchedulingStrategySchema),
    success: z.boolean().optional(),
    message: z.string().optional(),
    timestamp: z.string().datetime().optional()
  }),
  z.array(SchedulingStrategySchema),
  // Tolerate legacy/alternate API shapes that may include selectors array and command_regex
  z.object({
    strategies: z.array(
      z.object({
        // Legacy fields from Go API config shape
        priority: z.boolean().optional(),
        execution_time: z.number().int().nonnegative().optional(),
        selectors: z
          .array(
            z.object({
              key: z.string().min(1),
              value: z.string().min(1)
            })
          )
          .optional(),
        command_regex: z.string().min(1).optional(),
        // Also tolerate modern fields if present
        strategy_type: StrategyType.optional(),
        selector: LabelSelectorMapSchema.optional(),
        time_slice_us: z.number().int().nonnegative().optional(),
        vruntime_boost: z.number().int().optional(),
        name: z.string().optional(),
        created_at: z.string().optional(),
        updated_at: z.string().optional()
      })
    ),
    success: z.boolean().optional(),
    message: z.string().optional(),
    timestamp: z.string().optional()
  }),
  z.array(
    z.object({
      priority: z.boolean().optional(),
      execution_time: z.number().int().nonnegative().optional(),
      selectors: z
        .array(
          z.object({
            key: z.string().min(1),
            value: z.string().min(1)
          })
        )
        .optional(),
      command_regex: z.string().min(1).optional(),
      strategy_type: StrategyType.optional(),
      selector: LabelSelectorMapSchema.optional(),
      time_slice_us: z.number().int().nonnegative().optional(),
      vruntime_boost: z.number().int().optional(),
      name: z.string().optional(),
      created_at: z.string().optional(),
      updated_at: z.string().optional()
    })
  ),
  // Go API shape: { scheduling: [...] }
  GoSchedulingStrategiesResponseSchema
]);

// =============================================================================
// MCP Tool Schemas
// =============================================================================

/**
 * Schema for MCP tool input
 */
export const McpToolInputSchema = z.object({
  instruction: z
    .string()
    .min(1, 'Instruction cannot be empty')
    .max(1000, 'Instruction cannot exceed 1000 characters')
});

/**
 * Schema for MCP tool response content
 */
export const McpToolResponseSchema = z.object({
  type: z.literal('text'),
  text: z.string()
});

/**
 * Schema for successful MCP tool response
 */
export const McpSuccessResponseSchema = z.object({
  isError: z.literal(false),
  content: z.array(McpToolResponseSchema)
});

/**
 * Schema for error MCP tool response
 */
export const McpErrorResponseSchema = z.object({
  isError: z.literal(true),
  content: z.array(McpToolResponseSchema)
});

/**
 * Union schema for all MCP tool responses
 */
export const McpToolResponseUnionSchema = z.union([
  McpSuccessResponseSchema,
  McpErrorResponseSchema
]);

// =============================================================================
// Type Exports (TypeScript types derived from Zod schemas)
// =============================================================================

export type LabelSelector = z.infer<typeof LabelSelectorSchema>;
export type LabelSelectors = z.infer<typeof LabelSelectorsSchema>;
export type LabelSelectorMap = z.infer<typeof LabelSelectorMapSchema>;
export type StrategyTypeEnum = z.infer<typeof StrategyType>;
export type PriorityLevelEnum = z.infer<typeof PriorityLevel>;

export type BaseStrategy = z.infer<typeof BaseStrategySchema>;
export type PriorityStrategy = z.infer<typeof PriorityStrategySchema>;
export type TimeSliceStrategy = z.infer<typeof TimeSliceStrategySchema>;
export type PriorityTimeSliceStrategy = z.infer<typeof PriorityTimeSliceStrategySchema>;
export type SchedulingStrategy = z.infer<typeof SchedulingStrategySchema>;
export type StrategyWithId = z.infer<typeof StrategyWithIdSchema>;

export type CreateStrategyRequest = z.infer<typeof CreateStrategyRequestSchema>;
export type CreateStrategyResponse = z.infer<typeof CreateStrategyResponseSchema>;
export type ErrorResponse = z.infer<typeof ErrorResponseSchema>;

export type McpToolInput = z.infer<typeof McpToolInputSchema>;
export type McpToolResponse = z.infer<typeof McpToolResponseSchema>;
export type McpSuccessResponse = z.infer<typeof McpSuccessResponseSchema>;
export type McpErrorResponse = z.infer<typeof McpErrorResponseSchema>;
export type McpToolResponseUnion = z.infer<typeof McpToolResponseUnionSchema>;

// =============================================================================
// Validation Helper Functions
// =============================================================================

/**
 * Validates and parses a scheduling strategy
 * @param data - Raw data to validate
 * @returns Parsed and validated scheduling strategy
 * @throws ZodError if validation fails
 */
export function validateSchedulingStrategy(data: unknown): SchedulingStrategy {
  return SchedulingStrategySchema.parse(data);
}

/**
 * Validates and parses a create strategy request
 * @param data - Raw request data to validate
 * @returns Parsed and validated request
 * @throws ZodError if validation fails
 */
export function validateCreateStrategyRequest(data: unknown): CreateStrategyRequest {
  return CreateStrategyRequestSchema.parse(data);
}

/**
 * Validates and parses MCP tool input
 * @param data - Raw input data to validate
 * @returns Parsed and validated input
 * @throws ZodError if validation fails
 */
export function validateMcpToolInput(data: unknown): McpToolInput {
  return McpToolInputSchema.parse(data);
}

/**
 * Safely validates data and returns result with error handling
 * @param schema - Zod schema to validate against
 * @param data - Data to validate
 * @returns Object with success flag and either data or error
 */
export function safeValidate<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: z.ZodError } {
  const result = schema.safeParse(data);
  
  if (result.success) {
    return { success: true, data: result.data };
  } else {
    return { success: false, error: result.error };
  }
}

/**
 * Converts Zod validation errors to human-readable messages
 * @param error - ZodError from validation failure
 * @returns Array of formatted error messages
 */
export function formatValidationErrors(error: z.ZodError): string[] {
  return error.issues.map(issue => {
    const path = issue.path.length > 0 ? issue.path.join('.') : 'root';
    return `${path}: ${issue.message}`;
  });
}

/**
 * Strategy name generator utilities
 */
export class StrategyNameGenerator {
  private static lastTimestamp = 0;
  /**
   * Generates a unique strategy name with timestamp
   * @returns Unique strategy name in format "strategy-{timestamp}"
   */
  static generateTimestampName(): string {
    let timestamp = Date.now();
    if (timestamp <= StrategyNameGenerator.lastTimestamp) {
      // Ensure monotonic increase to avoid duplicates within same millisecond
      timestamp = StrategyNameGenerator.lastTimestamp + 1;
    }
    StrategyNameGenerator.lastTimestamp = timestamp;
    return `strategy-${timestamp}`;
  }

  /**
   * Generates a strategy name based on labels and type
   * @param strategyType - Type of strategy
   * @param labels - Label selector map
   * @returns Descriptive strategy name
   */
  static generateDescriptiveName(
    strategyType: StrategyTypeEnum,
    labels: LabelSelectorMap
  ): string {
    const labelPairs = Object.entries(labels)
      .map(([key, value]) => `${key}-${value}`)
      .join('-');
    
    const timestamp = Date.now().toString().slice(-6); // Last 6 digits for uniqueness
    
    return `${strategyType}-${labelPairs}-${timestamp}`;
  }

  /**
   * Validates strategy name format
   * @param name - Strategy name to validate
   * @returns True if name is valid
   */
  static isValidName(name: string): boolean {
    const result = BaseStrategySchema.pick({ name: true }).safeParse({ name });
    return result.success;
  }
}