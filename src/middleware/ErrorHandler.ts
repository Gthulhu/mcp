/**
 * Error Handling Middleware and Custom Error Classes
 * 
 * Centralized error handling system with custom error types,
 * error classification, and structured error responses.
 */

import { LoggerService, LogContext } from '../services/LoggerService';

/**
 * Error categories for classification
 */
export enum ErrorCategory {
  /** User input validation errors */
  VALIDATION = 'validation',
  /** API communication errors */
  API = 'api',
  /** Network connectivity issues */
  NETWORK = 'network',
  /** Authentication/authorization errors */
  AUTH = 'auth',
  /** Internal system errors */
  INTERNAL = 'internal',
  /** External service errors */
  EXTERNAL = 'external',
  /** Configuration errors */
  CONFIG = 'config',
  /** Resource not found */
  NOT_FOUND = 'not_found',
  /** Rate limiting errors */
  RATE_LIMIT = 'rate_limit',
  /** Timeout errors */
  TIMEOUT = 'timeout'
}

/**
 * Error severity levels
 */
export enum ErrorSeverity {
  /** Low impact, recoverable */
  LOW = 'low',
  /** Medium impact, may affect functionality */
  MEDIUM = 'medium',
  /** High impact, system functionality compromised */
  HIGH = 'high',
  /** Critical system failure */
  CRITICAL = 'critical'
}

/**
 * Base custom error class with structured information
 */
export abstract class BaseError extends Error {
  public readonly category: ErrorCategory;
  public readonly severity: ErrorSeverity;
  public readonly code: string;
  public readonly context?: LogContext;
  public readonly timestamp: Date;
  public readonly retryable: boolean;

  constructor(
    message: string,
    category: ErrorCategory,
    severity: ErrorSeverity,
    code: string,
    context?: LogContext,
    retryable = false
  ) {
    super(message);
    this.name = this.constructor.name;
    this.category = category;
    this.severity = severity;
    this.code = code;
    this.context = context;
    this.timestamp = new Date();
    this.retryable = retryable;

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor);
    }
  }

  /**
   * Convert error to structured object for logging/responses
   */
  public toJSON(): Record<string, any> {
    return {
      name: this.name,
      message: this.message,
      category: this.category,
      severity: this.severity,
      code: this.code,
      context: this.context,
      timestamp: this.timestamp.toISOString(),
      retryable: this.retryable,
      stack: this.stack,
    };
  }
}

/**
 * Validation error for input validation failures
 */
export class ValidationError extends BaseError {
  public readonly field?: string;
  public readonly value?: any;

  constructor(
    message: string,
    field?: string,
    value?: any,
    context?: LogContext
  ) {
    super(
      message,
      ErrorCategory.VALIDATION,
      ErrorSeverity.LOW,
      'VALIDATION_ERROR',
      context,
      false
    );
    this.field = field;
    this.value = value;
  }
}

/**
 * API communication error
 */
export class ApiError extends BaseError {
  public readonly statusCode?: number;
  public readonly responseData?: any;

  constructor(
    message: string,
    statusCode?: number,
    responseData?: any,
    context?: LogContext,
    retryable = false
  ) {
    super(
      message,
      ErrorCategory.API,
      statusCode && statusCode >= 500 ? ErrorSeverity.HIGH : ErrorSeverity.MEDIUM,
      `API_ERROR_${statusCode || 'UNKNOWN'}`,
      context,
      retryable
    );
    this.statusCode = statusCode;
    this.responseData = responseData;
  }
}

/**
 * Network connectivity error
 */
export class NetworkError extends BaseError {
  constructor(message: string, context?: LogContext) {
    super(
      message,
      ErrorCategory.NETWORK,
      ErrorSeverity.HIGH,
      'NETWORK_ERROR',
      context,
      true
    );
  }
}

/**
 * Authentication/authorization error
 */
export class AuthError extends BaseError {
  constructor(message: string, context?: LogContext) {
    super(
      message,
      ErrorCategory.AUTH,
      ErrorSeverity.MEDIUM,
      'AUTH_ERROR',
      context,
      false
    );
  }
}

/**
 * Configuration error
 */
export class ConfigError extends BaseError {
  constructor(message: string, context?: LogContext) {
    super(
      message,
      ErrorCategory.CONFIG,
      ErrorSeverity.HIGH,
      'CONFIG_ERROR',
      context,
      false
    );
  }
}

/**
 * Internal system error
 */
export class InternalError extends BaseError {
  constructor(message: string, context?: LogContext) {
    super(
      message,
      ErrorCategory.INTERNAL,
      ErrorSeverity.CRITICAL,
      'INTERNAL_ERROR',
      context,
      false
    );
  }
}

/**
 * Timeout error
 */
export class TimeoutError extends BaseError {
  public readonly timeoutMs: number;

  constructor(message: string, timeoutMs: number, context?: LogContext) {
    super(
      message,
      ErrorCategory.TIMEOUT,
      ErrorSeverity.MEDIUM,
      'TIMEOUT_ERROR',
      context,
      true
    );
    this.timeoutMs = timeoutMs;
  }
}

/**
 * Rate limiting error
 */
export class RateLimitError extends BaseError {
  public readonly retryAfter?: number;

  constructor(message: string, retryAfter?: number, context?: LogContext) {
    super(
      message,
      ErrorCategory.RATE_LIMIT,
      ErrorSeverity.MEDIUM,
      'RATE_LIMIT_ERROR',
      context,
      true
    );
    this.retryAfter = retryAfter;
  }
}

/**
 * Error Handler Class
 * 
 * Centralized error handling with logging, classification, and recovery strategies
 */
export class ErrorHandler {
  private logger: LoggerService;
  private errorCounts: Map<string, number> = new Map();

  constructor(logger?: LoggerService) {
    this.logger = logger || LoggerService.getInstance();
  }

  /**
   * Handle error with appropriate logging and classification
   */
  public handle(error: Error, context?: LogContext): BaseError {
    const structuredError = this.classifyError(error, context);
    
    // Log error based on severity
    this.logError(structuredError, context);
    
    // Track error counts
    this.trackError(structuredError);
    
    return structuredError;
  }

  /**
   * Classify generic errors into structured BaseError instances
   */
  private classifyError(error: Error, context?: LogContext): BaseError {
    // Return as-is if already a BaseError
    if (error instanceof BaseError) {
      return error;
    }

    // Classify based on error message/type
    const message = error.message.toLowerCase();

    if (message.includes('validation') || message.includes('invalid input')) {
      return new ValidationError(error.message, undefined, undefined, context);
    }

    if (message.includes('network') || message.includes('econnrefused') || message.includes('dns')) {
      return new NetworkError(error.message, context);
    }

    if (message.includes('timeout') || message.includes('etimedout')) {
      return new TimeoutError(error.message, 30000, context);
    }

    if (message.includes('unauthorized') || message.includes('forbidden')) {
      return new AuthError(error.message, context);
    }

    if (message.includes('config') || message.includes('environment')) {
      return new ConfigError(error.message, context);
    }

    // Default to internal error
    return new InternalError(error.message, context);
  }

  /**
   * Log error based on severity level
   */
  private logError(error: BaseError, context?: LogContext): void {
    const logContext = {
      ...context,
      errorCategory: error.category,
      errorCode: error.code,
      retryable: error.retryable,
    };

    switch (error.severity) {
      case ErrorSeverity.CRITICAL:
        this.logger.error(`CRITICAL ERROR: ${error.message}`, logContext, error);
        break;
      case ErrorSeverity.HIGH:
        this.logger.error(`HIGH SEVERITY: ${error.message}`, logContext, error);
        break;
      case ErrorSeverity.MEDIUM:
        this.logger.warn(`MEDIUM SEVERITY: ${error.message}`, logContext);
        break;
      case ErrorSeverity.LOW:
        this.logger.info(`LOW SEVERITY: ${error.message}`, logContext);
        break;
    }
  }

  /**
   * Track error counts for monitoring
   */
  private trackError(error: BaseError): void {
    const key = `${error.category}:${error.code}`;
    const currentCount = this.errorCounts.get(key) || 0;
    this.errorCounts.set(key, currentCount + 1);

    // Log high error counts
    if (currentCount > 0 && currentCount % 10 === 0) {
      this.logger.warn(`High error count detected: ${key} occurred ${currentCount + 1} times`);
    }
  }

  /**
   * Get error statistics
   */
  public getErrorStats(): Record<string, number> {
    return Object.fromEntries(this.errorCounts);
  }

  /**
   * Reset error counts (useful for testing)
   */
  public resetErrorCounts(): void {
    this.errorCounts.clear();
  }

  /**
   * Handle async operation with error handling
   */
  public async handleAsync<T>(
    operation: () => Promise<T>,
    context?: LogContext,
    retryCount = 0
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const structuredError = this.handle(error as Error, context);
      
      // Retry logic for retryable errors
      if (structuredError.retryable && retryCount < 3) {
        this.logger.info(`Retrying operation (attempt ${retryCount + 1}/3)`, context);
        await this.delay(Math.pow(2, retryCount) * 1000); // Exponential backoff
        return this.handleAsync(operation, context, retryCount + 1);
      }
      
      throw structuredError;
    }
  }

  /**
   * Handle sync operation with error handling  
   */
  public handleSync<T>(
    operation: () => T,
    context?: LogContext
  ): T {
    try {
      return operation();
    } catch (error) {
      throw this.handle(error as Error, context);
    }
  }

  /**
   * Create error response for API/MCP responses
   */
  public createErrorResponse(error: BaseError): {
    isError: true;
    content: Array<{ type: 'text'; text: string }>;
  } {
    const errorMessage = this.formatErrorForUser(error);
    
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: errorMessage,
        },
      ],
    };
  }

  /**
   * Format error message for user consumption
   */
  private formatErrorForUser(error: BaseError): string {
    switch (error.category) {
      case ErrorCategory.VALIDATION:
        return `❌ Invalid input: ${error.message}`;
      case ErrorCategory.API:
        return `❌ API error: ${error.message}`;
      case ErrorCategory.NETWORK:
        return `❌ Network error: Unable to connect to Gthulhu API. Please check your connection and try again.`;
      case ErrorCategory.AUTH:
        return `❌ Authentication error: ${error.message}`;
      case ErrorCategory.TIMEOUT:
        return `❌ Timeout error: Operation took too long to complete. Please try again.`;
      case ErrorCategory.RATE_LIMIT:
        return `❌ Rate limit exceeded: ${error.message}`;
      default:
        return `❌ An error occurred: ${error.message}`;
    }
  }

  /**
   * Delay utility for retry logic
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Export default instance
export const errorHandler = new ErrorHandler();