import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Logger config aligns with LoggerService initializer
export const LoggerConfigSchema = z.object({
  level: z.enum(['error','warn','info','http','verbose','debug','silly']).optional(),
  console: z.boolean().optional(),
  file: z.boolean().optional(),
  json: z.boolean().optional(),
  logDir: z.string().optional(),
  maxSize: z.string().optional(),
  maxFiles: z.union([z.number(), z.string()]).optional(),
  service: z.string().optional(),
});

// API config for GthulhuApiClient
export const ApiConfigSchema = z.object({
  baseUrl: z.string().url({ message: 'GTHULHU_API_URL must be a valid URL' }),
  apiToken: z.string().min(1, 'GTHULHU_API_TOKEN is required'),
  timeout: z.number().int().positive().optional(),
  maxRetries: z.number().int().min(0).optional(),
  retryDelay: z.number().int().min(0).optional(),
  enableLogging: z.boolean().optional(),
});

// MCP server config surface
export const MCPServerConfigSchema = z.object({
  apiUrl: z.string().url({ message: 'GTHULHU_API_URL must be a valid URL' }),
  authToken: z.string().min(1, 'GTHULHU_API_TOKEN is required'),
  debug: z.boolean().optional(),
  timeout: z.number().int().positive().optional(),
});

export const AppConfigSchema = z.object({
  mcp: MCPServerConfigSchema,
  api: ApiConfigSchema,
  logging: LoggerConfigSchema.optional(),
});

export type AppConfig = z.infer<typeof AppConfigSchema>;

export class ConfigService {
  // Load from environment and optional JSON file
  static load(configPath?: string): AppConfig {
    const fileConfig = this.loadFromFile(configPath);

    const envConfig = this.loadFromEnv();

    // Merge with precedence: env > file > defaults
    const merged: AppConfig = {
      mcp: {
        apiUrl: envConfig.mcp.apiUrl || fileConfig.mcp.apiUrl,
        authToken: envConfig.mcp.authToken || fileConfig.mcp.authToken,
        debug: envConfig.mcp.debug ?? fileConfig.mcp.debug ?? false,
        timeout: envConfig.mcp.timeout ?? fileConfig.mcp.timeout ?? 30000,
      },
      api: {
        baseUrl: envConfig.api.baseUrl || fileConfig.api.baseUrl,
        apiToken: envConfig.api.apiToken || fileConfig.api.apiToken,
        timeout: envConfig.api.timeout ?? fileConfig.api.timeout ?? 5000,
        maxRetries: envConfig.api.maxRetries ?? fileConfig.api.maxRetries ?? 3,
        retryDelay: envConfig.api.retryDelay ?? fileConfig.api.retryDelay ?? 1000,
        enableLogging: envConfig.api.enableLogging ?? fileConfig.api.enableLogging ?? false,
      },
      logging: {
        level: envConfig.logging?.level || fileConfig.logging?.level || 'info',
        console: envConfig.logging?.console ?? fileConfig.logging?.console ?? true,
        file: envConfig.logging?.file ?? fileConfig.logging?.file ?? true,
        json: envConfig.logging?.json ?? fileConfig.logging?.json ?? false,
        logDir: envConfig.logging?.logDir || fileConfig.logging?.logDir || 'logs',
        maxSize: envConfig.logging?.maxSize || fileConfig.logging?.maxSize || '20MB',
        maxFiles: envConfig.logging?.maxFiles ?? fileConfig.logging?.maxFiles ?? 5,
        service: envConfig.logging?.service || fileConfig.logging?.service || 'gthulhu-mcp-server',
      },
    } as AppConfig;

    const validated = AppConfigSchema.safeParse(merged);
    if (!validated.success) {
      const issues = validated.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
      throw new Error(`Invalid configuration: ${issues}`);
    }
    return validated.data;
  }

  static getMcpConfig(configPath?: string) {
    return this.load(configPath).mcp;
  }

  static getApiConfig(configPath?: string) {
    return this.load(configPath).api;
  }

  private static loadFromFile(configPath?: string): AppConfig {
    const defaultPath = path.join(process.cwd(), 'config', 'config.json');
    const fullPath = configPath || process.env.GTHULHU_MCP_CONFIG || defaultPath;
    if (fs.existsSync(fullPath)) {
      try {
        const raw = fs.readFileSync(fullPath, 'utf8');
        const json = JSON.parse(raw);
        // Allow partial and fill defaults below
        const mcp = json.mcp || {};
        const api = json.api || {};
        const logging = json.logging || {};
        return {
          mcp: {
            apiUrl: mcp.apiUrl || '',
            authToken: mcp.authToken || '',
            debug: mcp.debug,
            timeout: mcp.timeout,
          },
          api: {
            baseUrl: api.baseUrl || '',
            apiToken: api.apiToken || '',
            timeout: api.timeout,
            maxRetries: api.maxRetries,
            retryDelay: api.retryDelay,
            enableLogging: api.enableLogging,
          },
          logging,
        } as AppConfig;
      } catch (e) {
        throw new Error(`Failed to load config file at ${fullPath}: ${(e as Error).message}`);
      }
    }

    // No file - return empty placeholders to be filled by env/defaults
    return {
      mcp: { apiUrl: '', authToken: '' },
      api: { baseUrl: '', apiToken: '' },
      logging: {},
    } as AppConfig;
  }

  private static loadFromEnv(): AppConfig {
    const bool = (v: string | undefined) => v === undefined ? undefined : /^(1|true|yes|on)$/i.test(v);
    const int = (v: string | undefined) => v === undefined ? undefined : Number.parseInt(v, 10);

    const apiUrl = process.env.GTHULHU_API_URL;
    const apiToken = process.env.GTHULHU_API_TOKEN;

    return {
      mcp: {
        apiUrl: apiUrl || '',
        authToken: apiToken || '',
        debug: bool(process.env.GTHULHU_MCP_DEBUG),
        timeout: int(process.env.GTHULHU_API_TIMEOUT),
      },
      api: {
        baseUrl: apiUrl || '',
        apiToken: apiToken || '',
        timeout: int(process.env.GTHULHU_API_TIMEOUT),
        maxRetries: int(process.env.GTHULHU_API_MAX_RETRIES),
        retryDelay: int(process.env.GTHULHU_API_RETRY_DELAY),
        enableLogging: bool(process.env.GTHULHU_API_LOGGING),
      },
      logging: {
        level: process.env.GTHULHU_LOG_LEVEL as any,
        console: bool(process.env.GTHULHU_LOG_CONSOLE),
        file: bool(process.env.GTHULHU_LOG_FILE),
        json: bool(process.env.GTHULHU_LOG_JSON),
        logDir: process.env.GTHULHU_LOG_DIR,
        maxSize: process.env.GTHULHU_LOG_MAX_SIZE,
        maxFiles: int(process.env.GTHULHU_LOG_MAX_FILES) ?? process.env.GTHULHU_LOG_MAX_FILES,
        service: process.env.GTHULHU_LOG_SERVICE,
      },
    } as AppConfig;
  }
}
