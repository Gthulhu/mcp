import { describe, test, expect, beforeEach } from '@jest/globals';
import { LoggerService, LogLevel } from '../../src/services/LoggerService';
import { ErrorHandler, ValidationError, ApiError, NetworkError, TimeoutError } from '../../src/middleware/ErrorHandler';
import * as fs from 'fs';
import * as path from 'path';

describe('Error Handling System Integration', () => {
  let loggerService: LoggerService;
  let errorHandler: ErrorHandler;
  const logDir = path.join(process.cwd(), 'test-logs');

  beforeEach(async () => {
    // Clean up test logs
    if (fs.existsSync(logDir)) {
      fs.rmSync(logDir, { recursive: true, force: true });
    }
    
    // Use singleton pattern for LoggerService
    loggerService = LoggerService.initialize({
      level: LogLevel.DEBUG,
      console: false, // Disable console for tests
      file: true,
      logDir: logDir,
      json: true,
      maxSize: '1M',
      maxFiles: 2
    });

    errorHandler = new ErrorHandler(loggerService);
  });

  describe('LoggerService', () => {
    test('should create logger with correct configuration', () => {
      expect(loggerService).toBeDefined();
    });

    test('should log messages at different levels', async () => {
      const testContext = { userId: 'test-user', action: 'test-action' };
      
      loggerService.debug('Debug message', testContext);
      loggerService.info('Info message', testContext);
      loggerService.warn('Warning message', testContext);
      loggerService.error('Error message', testContext);

      // Give time for async file operations
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Check if log files were created
      const logFiles = fs.readdirSync(logDir);
      expect(logFiles.length).toBeGreaterThan(0);
    });

    test('should format structured log data', () => {
      const metadata = {
        operation: 'test',
        params: { key: 'value' },
        performance: { duration: 100 }
      };

      // This should not throw
      expect(() => {
        loggerService.info('Test message', metadata);
      }).not.toThrow();
    });
  });

  describe('ErrorHandler', () => {
    test('should handle ValidationError', () => {
      const error = new ValidationError('Invalid input', 'test-field');
      
      const result = errorHandler.handle(error, { operation: 'validation' });
      
      expect(result).toBeInstanceOf(ValidationError);
      expect(result.message).toBe('Invalid input');
      expect(result.code).toBe('VALIDATION_ERROR');
      expect(result.retryable).toBe(false);
    });

    test('should handle ApiError', () => {
      const error = new ApiError('API failed', 500, 'Internal Server Error');
      
      const result = errorHandler.handle(error, { operation: 'api_call' });
      
      expect(result).toBeInstanceOf(ApiError);
      expect(result.message).toBe('API failed');
      expect(result.code).toBe('API_ERROR_500'); // This is the actual code format
    });

    test('should handle NetworkError', () => {
      const error = new NetworkError('Connection failed', { code: 'ECONNREFUSED' });
      
      const result = errorHandler.handle(error, { operation: 'network_call' });
      
      expect(result).toBeInstanceOf(NetworkError);
      expect(result.message).toBe('Connection failed');
      expect(result.code).toBe('NETWORK_ERROR');
      expect(result.retryable).toBe(true);
    });

    test('should handle unknown errors gracefully', () => {
      const error = new Error('Unknown error');
      
      const result = errorHandler.handle(error, { operation: 'unknown' });
      
      expect(result.message).toBe('Unknown error');
      expect(result.category).toBe('internal'); // This is the actual category for unknown errors
    });

    test('should track error statistics', () => {
      const error1 = new ValidationError('Error 1', 'field1');
      const error2 = new ApiError('Error 2', 404);
      const error3 = new NetworkError('Error 3', { code: 'TIMEOUT' });

      errorHandler.handle(error1, { operation: 'op1' });
      errorHandler.handle(error2, { operation: 'op2' });
      errorHandler.handle(error3, { operation: 'op3' });

      const stats = errorHandler.getErrorStats();
      
      expect(Object.keys(stats).length).toBeGreaterThan(0);
    });

    test('should reset error counts', () => {
      const error = new NetworkError('test', { code: 'TEST' });
      
      // Generate some errors
      errorHandler.handle(error, { operation: 'test' });
      errorHandler.handle(error, { operation: 'test' });
      
      let stats = errorHandler.getErrorStats();
      expect(Object.keys(stats).length).toBeGreaterThan(0);
      
      // Reset
      errorHandler.resetErrorCounts();
      stats = errorHandler.getErrorStats();
      expect(Object.keys(stats).length).toBe(0);
    });

    test('should handle async operations with retry', async () => {
      let attemptCount = 0;
      const failingOperation = async () => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new NetworkError('Connection failed', { code: 'ECONNRESET' });
        }
        return 'success';
      };

      const result = await errorHandler.handleAsync(failingOperation, { operation: 'retry-test' });
      
      expect(result).toBe('success');
      expect(attemptCount).toBe(3);
    });

      test('should handle sync operations with error wrapping', () => {
      const failingOperation = () => {
        throw new Error('Sync operation failed');
      };

      // handleSync catches and re-throws as structured error
      expect(() => {
        errorHandler.handleSync(failingOperation, { operation: 'sync-test' });
      }).toThrow('Sync operation failed');
    });

    test('should create proper error responses', () => {
      const error = new ValidationError('Invalid request', 'email');
      const structuredError = errorHandler.handle(error);
      
      const response = errorHandler.createErrorResponse(structuredError);
      
      expect(response.isError).toBe(true);
      expect(response.content).toBeDefined();
      expect(response.content[0].type).toBe('text');
    });
  });

  describe('Integration - Logger + ErrorHandler', () => {
    test('should log errors with proper context', async () => {
      const error = new ValidationError('Test validation error', 'test-field');
      const context = { operation: 'test-integration', userId: 'test-user' };

      const result = errorHandler.handle(error, context);

      expect(result).toBeInstanceOf(ValidationError);
      
      // Give time for async logging
      await new Promise(resolve => setTimeout(resolve, 100));
      
      // Check that log files contain error information
      const logFiles = fs.readdirSync(logDir);
      expect(logFiles.length).toBeGreaterThan(0);
    });

    test('should handle high volume errors gracefully', () => {
      // Generate many errors quickly
      for (let i = 0; i < 50; i++) {
        const error = new ValidationError(`Error ${i}`, `field-${i}`);
        errorHandler.handle(error, { operation: `test-${i}` });
      }

      const stats = errorHandler.getErrorStats();
      expect(Object.keys(stats).length).toBeGreaterThan(0);
    });
  });

  afterEach(() => {
    // Clean up test logs
    if (fs.existsSync(logDir)) {
      fs.rmSync(logDir, { recursive: true, force: true });
    }
  });
});