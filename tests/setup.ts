/**
 * Jest setup file for global test configuration
 */

// Global test timeout
jest.setTimeout(10000);

// Mock environment variables for testing
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

// Global test utilities can be added here
export {};