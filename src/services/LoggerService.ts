/**
 * Logger Service
 * 
 * Centralized logging system using Winston with structured logging,
 * multiple transports, and contextual information.
 */

import winston from 'winston';
import path from 'path';

/**
 * Log levels configuration
 */
export enum LogLevel {
  ERROR = 'error',
  WARN = 'warn',
  INFO = 'info',
  HTTP = 'http',
  VERBOSE = 'verbose',
  DEBUG = 'debug',
  SILLY = 'silly'
}

/**
 * Logger configuration options
 */
export interface LoggerConfig {
  /** Log level (default: 'info') */
  level?: LogLevel;
  /** Enable console logging (default: true) */
  console?: boolean;
  /** Enable file logging (default: true) */
  file?: boolean;
  /** Log file directory (default: 'logs') */
  logDir?: string;
  /** Enable JSON format (default: false for development) */
  json?: boolean;
  /** Service name for structured logging */
  service?: string;
  /** Maximum log file size (default: '20MB') */
  maxSize?: string;
  /** Maximum number of log files (default: 5) */
  maxFiles?: number;
}

/**
 * Context information for log entries
 */
export interface LogContext {
  /** Request ID for tracing */
  requestId?: string;
  /** User ID if available */
  userId?: string;
  /** Component or module name */
  component?: string;
  /** Operation being performed */
  operation?: string;
  /** Additional metadata */
  metadata?: Record<string, any>;
  /** Allow additional properties for flexibility */
  [key: string]: any;
}

/**
 * Logger Service Class
 * 
 * Provides structured logging with context support, multiple transports,
 * and proper error handling for the MCP server.
 */
export class LoggerService {
  private static instance: LoggerService;
  private logger: winston.Logger;
  private config: Required<LoggerConfig>;

  private constructor(config: LoggerConfig = {}) {
    this.config = {
      level: config.level || LogLevel.INFO,
      console: config.console !== false,
      file: config.file !== false,
      logDir: config.logDir || 'logs',
      json: config.json || false,
      service: config.service || 'gthulhu-mcp-server',
      maxSize: config.maxSize || '20MB',
      maxFiles: config.maxFiles || 5,
    };

    this.logger = this.createLogger();
  }

  /**
   * Get singleton instance of LoggerService
   */
  public static getInstance(config?: LoggerConfig): LoggerService {
    if (!LoggerService.instance) {
      LoggerService.instance = new LoggerService(config);
    }
    return LoggerService.instance;
  }

  /**
   * Initialize logger with configuration
   */
  public static initialize(config: LoggerConfig): LoggerService {
    LoggerService.instance = new LoggerService(config);
    return LoggerService.instance;
  }

  /**
   * Create Winston logger instance with configured transports
   */
  private createLogger(): winston.Logger {
    const transports: winston.transport[] = [];

    // Console transport
    if (this.config.console) {
      transports.push(
        new winston.transports.Console({
          level: this.config.level,
          format: this.config.json
            ? winston.format.combine(
                winston.format.timestamp(),
                winston.format.errors({ stack: true }),
                winston.format.json()
              )
            : winston.format.combine(
                winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
                winston.format.errors({ stack: true }),
                winston.format.colorize(),
                winston.format.printf(({ timestamp, level, message, service, ...meta }) => {
                  const metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
                  return `${timestamp} [${service}] ${level}: ${message} ${metaStr}`;
                })
              )
        })
      );
    }

    // File transports
    if (this.config.file) {
      // Error log file
      transports.push(
        new winston.transports.File({
          filename: path.join(this.config.logDir, 'error.log'),
          level: 'error',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.json()
          ),
          maxsize: this.parseSize(this.config.maxSize),
          maxFiles: this.config.maxFiles,
        })
      );

      // Combined log file
      transports.push(
        new winston.transports.File({
          filename: path.join(this.config.logDir, 'combined.log'),
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.errors({ stack: true }),
            winston.format.json()
          ),
          maxsize: this.parseSize(this.config.maxSize),
          maxFiles: this.config.maxFiles,
        })
      );
    }

    return winston.createLogger({
      level: this.config.level,
      defaultMeta: { service: this.config.service },
      transports,
      exitOnError: false,
    });
  }

  /**
   * Parse size string to bytes
   */
  private parseSize(sizeStr: string): number {
    const match = sizeStr.match(/^(\d+)([KMGT]?B?)$/i);
    if (!match) return 20 * 1024 * 1024; // Default 20MB

    const size = parseInt(match[1]);
    const unit = match[2].toUpperCase();

    const multipliers: Record<string, number> = {
      'B': 1,
      'KB': 1024,
      'MB': 1024 * 1024,
      'GB': 1024 * 1024 * 1024,
      'TB': 1024 * 1024 * 1024 * 1024,
    };

    return size * (multipliers[unit] || multipliers['MB']);
  }

  /**
   * Create child logger with context
   */
  public child(context: LogContext): winston.Logger {
    return this.logger.child(context);
  }

  /**
   * Error level logging
   */
  public error(message: string, context?: LogContext, error?: Error): void {
    this.log(LogLevel.ERROR, message, context, error);
  }

  /**
   * Warning level logging
   */
  public warn(message: string, context?: LogContext): void {
    this.log(LogLevel.WARN, message, context);
  }

  /**
   * Info level logging
   */
  public info(message: string, context?: LogContext): void {
    this.log(LogLevel.INFO, message, context);
  }

  /**
   * HTTP level logging
   */
  public http(message: string, context?: LogContext): void {
    this.log(LogLevel.HTTP, message, context);
  }

  /**
   * Debug level logging
   */
  public debug(message: string, context?: LogContext): void {
    this.log(LogLevel.DEBUG, message, context);
  }

  /**
   * Verbose level logging
   */
  public verbose(message: string, context?: LogContext): void {
    this.log(LogLevel.VERBOSE, message, context);
  }

  /**
   * Silly level logging
   */
  public silly(message: string, context?: LogContext): void {
    this.log(LogLevel.SILLY, message, context);
  }

  /**
   * Generic log method
   */
  private log(level: LogLevel, message: string, context?: LogContext, error?: Error): void {
    const logData: any = {
      message,
      level,
      timestamp: new Date().toISOString(),
      ...context,
    };

    if (error) {
      logData.error = {
        name: error.name,
        message: error.message,
        stack: error.stack,
      };
    }

    this.logger.log(level, logData);
  }

  /**
   * Log method execution timing
   */
  public time(operation: string, context?: LogContext): () => void {
    const startTime = Date.now();
    const requestId = context?.requestId || this.generateRequestId();

    this.debug(`Starting operation: ${operation}`, {
      ...context,
      requestId,
      operation,
      startTime,
    });

    return () => {
      const duration = Date.now() - startTime;
      this.info(`Completed operation: ${operation}`, {
        ...context,
        requestId,
        operation,
        duration,
      });
    };
  }

  /**
   * Log API request/response
   */
  public logApiCall(
    method: string,
    url: string,
    statusCode?: number,
    duration?: number,
    context?: LogContext
  ): void {
    const level = statusCode && statusCode >= 400 ? LogLevel.ERROR : LogLevel.HTTP;
    
    this.log(level, `API ${method} ${url}`, {
      ...context,
      method,
      url,
      statusCode,
      duration,
    });
  }

  /**
   * Log strategy operations
   */
  public logStrategyOperation(
    operation: string,
    strategyType: string,
    labelsText: string,
    success: boolean,
    context?: LogContext
  ): void {
    const level = success ? LogLevel.INFO : LogLevel.ERROR;
    
    this.log(level, `Strategy ${operation}: ${strategyType}`, {
      ...context,
      operation,
      strategyType,
      labelsText,
      success,
    });
  }

  /**
   * Generate unique request ID
   */
  public generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get current logger configuration
   */
  public getConfig(): Required<LoggerConfig> {
    return { ...this.config };
  }

  /**
   * Update log level at runtime
   */
  public setLevel(level: LogLevel): void {
    this.config.level = level;
    this.logger.level = level;
    this.info(`Log level changed to: ${level}`);
  }

  /**
   * Create metrics logger for performance monitoring
   */
  public metrics(): {
    requestCount: (context?: LogContext) => void;
    responseTime: (duration: number, context?: LogContext) => void;
    errorCount: (error: Error, context?: LogContext) => void;
  } {
    return {
      requestCount: (context?: LogContext) => {
        this.info('Request received', {
          ...context,
          metric: 'request_count',
        });
      },
      responseTime: (duration: number, context?: LogContext) => {
        this.info('Response time recorded', {
          ...context,
          metric: 'response_time',
          duration,
        });
      },
      errorCount: (error: Error, context?: LogContext) => {
        this.error('Error occurred', context, error);
      },
    };
  }

  /**
   * Flush all transports (useful for testing)
   */
  public async flush(): Promise<void> {
    return new Promise((resolve) => {
      // Give time for async log writes to complete
      setTimeout(resolve, 100);
    });
  }

  /**
   * Close all transports
   */
  public close(): void {
    this.logger.close();
  }
}

// Export default instance for convenience
export const logger = LoggerService.getInstance();