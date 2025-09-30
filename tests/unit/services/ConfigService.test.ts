import { describe, test, expect, beforeEach, afterEach } from '@jest/globals';
import { ConfigService, ConfigFactory, ConfigSchema } from '../../../src/services/ConfigService';
import { LogLevel } from '../../../src/services/LoggerService';
import * as fs from 'fs';
import * as path from 'path';

describe('ConfigService', () => {
  const testConfigDir = path.join(process.cwd(), 'test-config');
  const testConfigPath = path.join(testConfigDir, 'test-config.json');

  beforeEach(() => {
    // Clean up any existing instance
    (ConfigService as any).instance = undefined;
    
    // Create test config directory
    if (!fs.existsSync(testConfigDir)) {
      fs.mkdirSync(testConfigDir, { recursive: true });
    }
  });

  afterEach(() => {
    // Clean up test files
    if (fs.existsSync(testConfigDir)) {
      fs.rmSync(testConfigDir, { recursive: true, force: true });
    }
    
    // Clean up environment variables
    delete process.env.GTHULHU_MCP_HOST;
    delete process.env.GTHULHU_MCP_PORT;
    delete process.env.GTHULHU_API_URL;
    delete process.env.GTHULHU_AUTH_TOKEN;
  });

  describe('Configuration Loading', () => {
    test('should load default configuration when no file exists', () => {
      const configService = ConfigService.getInstance();
      const config = configService.getConfig();

      expect(config).toBeDefined();
      expect(config.server.host).toBe('localhost');
      expect(config.server.port).toBe(3000);
      expect(config.logging.level).toBe(LogLevel.INFO);
    });

    test('should load configuration from JSON file', () => {
      const testConfig = {
        server: {
          host: '127.0.0.1',
          port: 4000,
          environment: 'staging' as const,
        },
        gthulhuApi: {
          baseUrl: 'https://test-api.example.com',
          timeout: 15000,
          retryAttempts: 2,
          retryDelay: 2000,
        },
      };

      fs.writeFileSync(testConfigPath, JSON.stringify(testConfig, null, 2));

      const configService = ConfigService.initialize(testConfigPath);
      const config = configService.getConfig();

      expect(config.server.host).toBe('127.0.0.1');
      expect(config.server.port).toBe(4000);
      expect(config.server.environment).toBe('staging');
      expect(config.gthulhuApi.baseUrl).toBe('https://test-api.example.com');
      expect(config.gthulhuApi.timeout).toBe(15000);
    });

    test('should override file config with environment variables', () => {
      const testConfig = {
        server: {
          host: '127.0.0.1',
          port: 4000,
          environment: 'staging' as const,
        },
      };

      fs.writeFileSync(testConfigPath, JSON.stringify(testConfig, null, 2));

      // Set environment variables
      process.env.GTHULHU_MCP_HOST = '0.0.0.0';
      process.env.GTHULHU_MCP_PORT = '8080';
      process.env.GTHULHU_API_URL = 'https://env-api.example.com';

      const configService = ConfigService.initialize(testConfigPath);
      const config = configService.getConfig();

      expect(config.server.host).toBe('0.0.0.0');
      expect(config.server.port).toBe(8080);
      expect(config.gthulhuApi.baseUrl).toBe('https://env-api.example.com');
    });

    test('should handle malformed JSON file gracefully', () => {
      fs.writeFileSync(testConfigPath, '{ invalid json }');

      const configService = ConfigService.initialize(testConfigPath);
      const config = configService.getConfig();

      // Should fall back to defaults
      expect(config.server.host).toBe('localhost');
      expect(config.server.port).toBe(3000);
    });
  });

  describe('Configuration Access', () => {
    test('should provide typed access to configuration sections', () => {
      const configService = ConfigService.getInstance();

      const serverConfig = configService.getServerConfig();
      expect(serverConfig.host).toBeDefined();
      expect(typeof serverConfig.port).toBe('number');

      const apiConfig = configService.getGthulhuApiConfig();
      expect(apiConfig.baseUrl).toBeDefined();
      expect(typeof apiConfig.timeout).toBe('number');

      const authConfig = configService.getAuthConfig();
      expect(authConfig.type).toBeDefined();

      const loggingConfig = configService.getLoggingConfig();
      expect(loggingConfig.level).toBeDefined();

      const mcpConfig = configService.getMcpConfig();
      expect(mcpConfig.name).toBeDefined();

      const securityConfig = configService.getSecurityConfig();
      expect(typeof securityConfig.enableCors).toBe('boolean');
    });
  });

  describe('Configuration Validation', () => {
    test('should validate correct configuration', () => {
      const validConfig = {
        server: {
          host: 'localhost',
          port: 3000,
          environment: 'development' as const,
        },
        gthulhuApi: {
          baseUrl: 'http://localhost:8080',
          timeout: 30000,
          retryAttempts: 3,
          retryDelay: 1000,
        },
        auth: {
          type: 'bearer' as const,
          token: 'test-token',
          headerName: 'Authorization',
        },
      };

      const configService = ConfigService.getInstance();
      const validation = configService.validateConfig(validConfig);

      expect(validation.valid).toBe(true);
      expect(validation.errors).toBeUndefined();
    });

    test('should reject invalid configuration', () => {
      const invalidConfig = {
        server: {
          host: 'localhost',
          port: -1, // Invalid port
          environment: 'invalid' as any,
        },
        gthulhuApi: {
          baseUrl: 'not-a-url', // Invalid URL
          timeout: -1000, // Invalid timeout
          retryAttempts: 0,
          retryDelay: 0,
        },
      };

      const configService = ConfigService.getInstance();
      const validation = configService.validateConfig(invalidConfig as any);

      expect(validation.valid).toBe(false);
      expect(validation.errors).toBeDefined();
      expect(validation.errors!.length).toBeGreaterThan(0);
    });
  });

  describe('Configuration Updates', () => {
    test('should update configuration at runtime', () => {
      const configService = ConfigService.getInstance();
      
      const originalPort = configService.getServerConfig().port;
      
      configService.updateConfig({
        server: {
          host: 'localhost',
          port: 9999,
          environment: 'development',
        },
      });

      const updatedPort = configService.getServerConfig().port;
      expect(updatedPort).toBe(9999);
      expect(updatedPort).not.toBe(originalPort);
    });

    test('should reject invalid configuration updates', () => {
      const configService = ConfigService.getInstance();

      expect(() => {
        configService.updateConfig({
          server: {
            host: 'localhost',
            port: -1, // Invalid port
            environment: 'development',
          },
        });
      }).toThrow();
    });
  });

  describe('Configuration Persistence', () => {
    test('should save configuration to file', () => {
      const configService = ConfigService.getInstance();
      
      configService.updateConfig({
        server: {
          host: 'test-host',
          port: 7777,
          environment: 'development',
        },
      });

      configService.saveConfig(testConfigPath);

      expect(fs.existsSync(testConfigPath)).toBe(true);

      const savedConfig = JSON.parse(fs.readFileSync(testConfigPath, 'utf-8'));
      expect(savedConfig.server.host).toBe('test-host');
      expect(savedConfig.server.port).toBe(7777);
    });

    test('should reload configuration from file', () => {
      const initialConfig = {
        server: {
          host: 'initial-host',
          port: 5555,
          environment: 'development' as const,
        },
      };

      fs.writeFileSync(testConfigPath, JSON.stringify(initialConfig, null, 2));
      const configService = ConfigService.initialize(testConfigPath);

      expect(configService.getServerConfig().host).toBe('initial-host');

      // Update the file
      const updatedConfig = {
        server: {
          host: 'updated-host',
          port: 6666,
          environment: 'staging' as const,
        },
      };

      fs.writeFileSync(testConfigPath, JSON.stringify(updatedConfig, null, 2));
      configService.reloadConfig();

      expect(configService.getServerConfig().host).toBe('updated-host');
      expect(configService.getServerConfig().port).toBe(6666);
    });
  });

  describe('Configuration Sanitization', () => {
    test('should sanitize sensitive data', () => {
      const configService = ConfigService.getInstance();
      
      configService.updateConfig({
        auth: {
          type: 'bearer',
          token: 'super-secret-token',
          headerName: 'Authorization',
        },
      });

      const sanitized = configService.getSanitizedConfig();
      expect(sanitized.auth?.token).toBe('***REDACTED***');
    });
  });

  describe('Configuration Serialization', () => {
    test('should serialize configuration to JSON', () => {
      const configService = ConfigService.getInstance();
      const jsonString = configService.toJSON();

      expect(() => JSON.parse(jsonString)).not.toThrow();
      
      const parsed = JSON.parse(jsonString);
      expect(parsed.server).toBeDefined();
      expect(parsed.gthulhuApi).toBeDefined();
    });
  });
});

describe('ConfigFactory', () => {
  describe('Development Configuration', () => {
    test('should create valid development configuration', () => {
      const devConfig = ConfigFactory.createDevelopmentConfig();

      expect(devConfig.server?.environment).toBe('development');
      expect(devConfig.logging?.level).toBe(LogLevel.DEBUG);
      expect(devConfig.security?.enableRateLimit).toBe(false);
      
      // Should be valid when merged with defaults
      const validation = ConfigSchema.safeParse(devConfig);
      expect(validation.success).toBe(true);
    });
  });

  describe('Production Configuration', () => {
    test('should create valid production configuration template', () => {
      const prodConfig = ConfigFactory.createProductionConfig();

      expect(prodConfig.server?.environment).toBe('production');
      expect(prodConfig.server?.host).toBe('0.0.0.0');
      expect(prodConfig.logging?.level).toBe(LogLevel.INFO);
      expect(prodConfig.logging?.json).toBe(true);
      expect(prodConfig.security?.enableRateLimit).toBe(true);
    });
  });

  describe('Testing Configuration', () => {
    test('should create valid testing configuration', () => {
      const testConfig = ConfigFactory.createTestingConfig();

      expect(testConfig.server?.port).toBe(0); // Random port
      expect(testConfig.logging?.level).toBe(LogLevel.ERROR);
      expect(testConfig.logging?.console).toBe(false);
      expect(testConfig.security?.enableCors).toBe(false);
    });
  });
});

describe('Configuration Schema Validation', () => {
  test('should validate complete configuration schema', () => {
    const completeConfig = {
      server: {
        host: 'localhost',
        port: 3000,
        environment: 'development' as const,
      },
      gthulhuApi: {
        baseUrl: 'http://localhost:8080',
        timeout: 30000,
        retryAttempts: 3,
        retryDelay: 1000,
      },
      auth: {
        type: 'bearer' as const,
        token: 'test-token',
        headerName: 'Authorization',
      },
      logging: {
        level: LogLevel.INFO,
        console: true,
        file: true,
        logDir: 'logs',
        json: false,
        service: 'test-service',
        maxSize: '20MB',
        maxFiles: 5,
      },
      mcp: {
        name: 'test-server',
        version: '1.0.0',
        toolTimeout: 30000,
        maxConcurrentRequests: 100,
      },
      security: {
        enableCors: true,
        corsOrigins: ['*'],
        enableRateLimit: true,
        rateLimitWindowMs: 900000,
        rateLimitMaxRequests: 100,
        enableRequestValidation: true,
      },
    };

    const result = ConfigSchema.safeParse(completeConfig);
    expect(result.success).toBe(true);
  });

  test('should provide meaningful validation errors', () => {
    const invalidConfig = {
      server: {
        host: '', // Empty host
        port: 70000, // Port out of range
        environment: 'invalid',
      },
      gthulhuApi: {
        baseUrl: 'not-a-url',
        timeout: -1,
      },
    };

    const result = ConfigSchema.safeParse(invalidConfig);
    expect(result.success).toBe(false);
    
    if (!result.success) {
      expect(result.error.errors.length).toBeGreaterThan(0);
      result.error.errors.forEach((error: any) => {
        expect(error.message).toBeDefined();
        expect(error.path).toBeDefined();
      });
    }
  });
});