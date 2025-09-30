module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src', '<rootDir>/tests'],
  testMatch: [
    '**/__tests__/**/*.ts',
    '**/?(*.)+(spec|test).ts'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest'
  },
  transformIgnorePatterns: [
    'node_modules/(?!(@modelcontextprotocol)/)'
  ],
  extensionsToTreatAsEsm: ['.ts'],
  globals: {
    'ts-jest': {
      useESM: true
    }
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/index.ts',
    '!src/cli.ts'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: [
    'text',
    'lcov',
    'html',
    'json-summary'
  ],
  coverageThreshold: {
    global: {
      branches: 90,
      functions: 90,
      lines: 90,
      statements: 90
    }
  },
  testTimeout: 10000,
  setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
  // Ensure each test file gets a fresh module registry so mocks don't leak across suites
  resetModules: true,
  moduleNameMapper: {
    '^@modelcontextprotocol/sdk/server/index.js$': '<rootDir>/tests/mocks/mcp-sdk-server-index.js',
    '^@modelcontextprotocol/sdk/server/stdio.js$': '<rootDir>/tests/mocks/mcp-sdk-server-stdio.js',
    '^@modelcontextprotocol/sdk/types.js$': '<rootDir>/tests/mocks/mcp-sdk-types.js'
  },
  moduleFileExtensions: ['ts', 'js', 'json'],
  verbose: true
};