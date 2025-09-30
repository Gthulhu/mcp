import fs from 'fs';
import path from 'path';
import { z } from 'zod';

// Schemas
export const ServerSchema = z.object({
	environment: z.enum(['development', 'staging', 'production']),
	host: z.string().default('localhost').optional(),
	port: z.number().int().min(0).optional(),
});

export const GthulhuApiSchema = z.object({
	baseUrl: z.string().url(),
	timeout: z.number().int().positive().optional(),
	maxRetries: z.number().int().min(0).optional(),
	retryDelay: z.number().int().min(0).optional(),
	logging: z.boolean().optional(),
});

export const AuthSchema = z.object({
	// Make optional to allow tests/config templates without token
	apiToken: z.string().optional(),
	// Compatibility fields used in some tests
	type: z.enum(['bearer']).default('bearer'),
	headerName: z.string().default('Authorization'),
	// alias field used in tests when sanitized
	token: z.string().optional(),
});

export const McpSchema = z.object({
	debug: z.boolean().optional(),
	timeout: z.number().int().positive().optional(),
	// Optional name for identification (compat with tests)
	name: z.string().default('gthulhu-mcp-server').optional(),
	// Optional public key path for JWT token retrieval
	publicKeyPath: z.string().optional(),
});

export const SecuritySchema = z.object({
	allowOrigins: z.array(z.string()).optional(),
	enableCors: z.boolean().default(true).optional(),
	enableRateLimit: z.boolean().default(false).optional(),
});

export const LoggingSchema = z.object({
	level: z.enum(['error','warn','info','http','verbose','debug','silly']).default('info').optional(),
	console: z.boolean().optional(),
	file: z.boolean().optional(),
	json: z.boolean().optional(),
	logDir: z.string().optional(),
	maxSize: z.string().optional(),
	maxFiles: z.number().int().min(1).optional(),
});

export const ConfigSchema = z.object({
	server: ServerSchema,
	gthulhuApi: GthulhuApiSchema,
	auth: AuthSchema,
	mcp: McpSchema,
	security: SecuritySchema,
	logging: LoggingSchema,
});

export type AppConfig = z.infer<typeof ConfigSchema>;

function bool(v: string | undefined): boolean | undefined {
	return v === undefined ? undefined : /^(1|true|yes|on)$/i.test(v);
}

function int(v: string | undefined): number | undefined {
	return v === undefined ? undefined : Number.parseInt(v, 10);
}

export class ConfigService {
	private static instance: ConfigService | undefined;
	private config: AppConfig;
	private filePath?: string;

	private constructor(config: AppConfig, filePath?: string) {
		this.config = config;
		this.filePath = filePath;
	}

	// Singleton accessors
	public static getInstance(): ConfigService {
		if (!this.instance) {
			this.instance = this.initialize();
		}
		return this.instance;
	}

	public static initialize(configPath?: string): ConfigService {
		const { config, filePath } = this.loadConfig(configPath);
		this.instance = new ConfigService(config, filePath);
		return this.instance;
	}

	// Load from file + env and validate
	public static loadConfig(configPath?: string): { config: AppConfig; filePath?: string } {
		const env = process.env;
		const defaultPath = path.join(process.cwd(), 'config', 'config.json');
		const filePath = configPath || env.GTHULHU_MCP_CONFIG || (fs.existsSync(defaultPath) ? defaultPath : undefined);

		let fileJson: Partial<AppConfig> = {};
		if (filePath && fs.existsSync(filePath)) {
			try {
				const raw = fs.readFileSync(filePath, 'utf8');
				fileJson = JSON.parse(raw);
			} catch (e) {
				// Malformed file should not crash; proceed with env/defaults
				fileJson = {} as Partial<AppConfig>;
			}
		}

		const merged: AppConfig = {
			server: {
				environment: (env.GTHULHU_ENV as any) || (fileJson.server?.environment as any) || 'development',
				host: env.GTHULHU_MCP_HOST || (fileJson.server as any)?.host || 'localhost',
				port: int(env.GTHULHU_MCP_PORT) ?? fileJson.server?.port ?? 3000,
			},
			gthulhuApi: {
				baseUrl:
					env.GTHULHU_API_URL ||
					fileJson.gthulhuApi?.baseUrl ||
					// fallback to alternative keys often used in example configs
					(fileJson as any).api?.baseUrl ||
					(fileJson as any).mcp?.apiUrl ||
					'http://localhost:8080',
				timeout: int(env.GTHULHU_API_TIMEOUT) ?? fileJson.gthulhuApi?.timeout ?? 5000,
				maxRetries: int(env.GTHULHU_API_MAX_RETRIES) ?? fileJson.gthulhuApi?.maxRetries ?? 3,
				retryDelay: int(env.GTHULHU_API_RETRY_DELAY) ?? fileJson.gthulhuApi?.retryDelay ?? 1000,
				logging: bool(env.GTHULHU_API_LOGGING) ?? fileJson.gthulhuApi?.logging ?? false,
			},
			auth: {
				apiToken:
					env.GTHULHU_AUTH_TOKEN ||
					env.GTHULHU_API_TOKEN ||
					fileJson.auth?.apiToken ||
					(fileJson as any).api?.apiToken ||
					(fileJson as any).mcp?.authToken,
				type: 'bearer',
				headerName: 'Authorization',
			},
			mcp: {
				debug: bool(env.GTHULHU_MCP_DEBUG) ?? fileJson.mcp?.debug ?? false,
				timeout: int(env.GTHULHU_MCP_TIMEOUT) ?? fileJson.mcp?.timeout ?? 30000,
				name: env.GTHULHU_MCP_NAME || fileJson.mcp?.name || 'gthulhu-mcp-server',
				publicKeyPath: (fileJson as any).mcp?.publicKeyPath,
			},
			security: {
				allowOrigins: (env.GTHULHU_ALLOW_ORIGINS ? env.GTHULHU_ALLOW_ORIGINS.split(',').map(s => s.trim()) : undefined) || fileJson.security?.allowOrigins,
				enableCors: bool(env.GTHULHU_ENABLE_CORS) ?? fileJson.security?.enableCors ?? true,
				enableRateLimit: bool(env.GTHULHU_ENABLE_RATELIMIT) ?? fileJson.security?.enableRateLimit ?? false,
			},
			logging: {
				level: (env.GTHULHU_LOG_LEVEL as any) || (fileJson as any).logging?.level || 'info',
				console: bool(env.GTHULHU_LOG_CONSOLE) ?? (fileJson as any).logging?.console ?? true,
				file: bool(env.GTHULHU_LOG_FILE) ?? (fileJson as any).logging?.file ?? true,
				json: bool(env.GTHULHU_LOG_JSON) ?? (fileJson as any).logging?.json ?? false,
				logDir: env.GTHULHU_LOG_DIR || (fileJson as any).logging?.logDir || 'logs',
				maxSize: env.GTHULHU_LOG_MAX_SIZE || (fileJson as any).logging?.maxSize || '20MB',
				maxFiles: int(env.GTHULHU_LOG_MAX_FILES) ?? (fileJson as any).logging?.maxFiles ?? 5,
			},
		} as AppConfig;

		try {
			const validated = ConfigSchema.parse(merged);
			return { config: validated, filePath };
		} catch (error) {
			const issues = (error as any).issues || (error as any).errors;
			throw new Error(`Configuration validation failed: ${JSON.stringify(issues, null, 2)}`);
		}
	}

	// Accessors
	public getConfig(): AppConfig {
		return this.config;
	}
	public server() { return this.config.server; }
	public gthulhuApi() { return this.config.gthulhuApi; }
	public auth() { return this.config.auth; }
	public mcp() { return this.config.mcp; }
	public security() { return this.config.security; }
	public logging() { return (this.config as any).logging; }

	public getFilePath(): string | undefined { return this.filePath; }

	// Backwards-compatible getters expected by tests
	public getServerConfig() { return this.server(); }
	public getGthulhuApiConfig() { return this.gthulhuApi(); }
	public getAuthConfig() { return this.auth(); }
	public getLoggingConfig() { return this.logging(); }
	public getMcpConfig() { return this.mcp(); }
	public getSecurityConfig() { return this.security(); }

	// Update config with partial and revalidate
	public update(partial: Partial<AppConfig>): AppConfig {
		// Normalize auth token alias
		const normalizedPartial: Partial<AppConfig> = { ...partial } as any;
		if (normalizedPartial.auth && (normalizedPartial as any).auth.token && !(normalizedPartial as any).auth.apiToken) {
			(normalizedPartial as any).auth.apiToken = (normalizedPartial as any).auth.token as any;
		}
		const next: AppConfig = {
			...this.config,
			...normalizedPartial,
			server: { ...this.config.server, ...normalizedPartial.server },
			gthulhuApi: { ...this.config.gthulhuApi, ...normalizedPartial.gthulhuApi },
			auth: { ...this.config.auth, ...normalizedPartial.auth },
			mcp: { ...this.config.mcp, ...normalizedPartial.mcp },
			security: { ...this.config.security, ...normalizedPartial.security },
			logging: { ...(this.config as any).logging, ...(normalizedPartial as any).logging },
		} as AppConfig;
		const validated = ConfigSchema.safeParse(next);
		if (!validated.success) {
			const issues = validated.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
			throw new Error(`Configuration validation failed: ${issues}`);
		}
		this.config = validated.data;
		return this.config;
	}

	// Methods expected by tests
	public validateConfig(configInput: any): { valid: boolean; errors?: string[] } {
		// Normalize input to our schema shape
		const normalized: any = {
			server: {
				environment: configInput?.server?.environment || 'development',
				host: configInput?.server?.host || 'localhost',
				port: configInput?.server?.port ?? 3000,
			},
			gthulhuApi: {
				baseUrl: configInput?.gthulhuApi?.baseUrl || 'http://localhost:8080',
				timeout: configInput?.gthulhuApi?.timeout ?? 5000,
				maxRetries: configInput?.gthulhuApi?.maxRetries ?? configInput?.gthulhuApi?.retryAttempts ?? 3,
				retryDelay: configInput?.gthulhuApi?.retryDelay ?? 1000,
				logging: configInput?.gthulhuApi?.logging ?? false,
			},
			auth: {
				apiToken: configInput?.auth?.apiToken || configInput?.auth?.token || 'placeholder-token',
				type: configInput?.auth?.type || 'bearer',
				headerName: configInput?.auth?.headerName || 'Authorization',
				token: configInput?.auth?.token,
			},
			mcp: {
				debug: configInput?.mcp?.debug ?? false,
				timeout: configInput?.mcp?.timeout ?? 30000,
				name: configInput?.mcp?.name || 'gthulhu-mcp-server',
			},
			security: {
				allowOrigins: configInput?.security?.allowOrigins,
				enableCors: configInput?.security?.enableCors ?? true,
				enableRateLimit: configInput?.security?.enableRateLimit ?? false,
			},
			logging: {
				level: configInput?.logging?.level || 'info',
				console: configInput?.logging?.console ?? true,
				file: configInput?.logging?.file ?? true,
				json: configInput?.logging?.json ?? false,
				logDir: configInput?.logging?.logDir || 'logs',
				maxSize: configInput?.logging?.maxSize || '20MB',
				maxFiles: configInput?.logging?.maxFiles ?? 5,
			},
		};
		const result = ConfigSchema.safeParse(normalized as AppConfig);
		if (result.success) {
			return { valid: true };
		}
		return { valid: false, errors: result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`) };
	}

	public updateConfig(partial: Partial<AppConfig>): AppConfig {
		return this.update(partial);
	}

	// Persistence
	public saveToFile(filePath?: string): void {
		const outPath = filePath || this.filePath || path.join(process.cwd(), 'config', 'config.json');
		const dir = path.dirname(outPath);
		if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
		// toJSON returns a string; write directly
		fs.writeFileSync(outPath, this.toJSON(), 'utf8');
		this.filePath = outPath;
	}

	public saveConfig(filePath?: string): void {
		this.saveToFile(filePath);
	}

	public reloadConfig(): void {
		const currentPath = this.filePath;
		const { config } = ConfigService.loadConfig(currentPath);
		this.config = config;
	}

	// Sanitize sensitive data for serialization (returns JSON string as tests expect JSON.parse on return value)
	public toJSON(): string {
		const redacted = this.config.auth.apiToken ? '***REDACTED***' : '';
		const obj = {
			...this.config,
			logging: (this.config as any).logging || {
				level: 'info', console: true, file: true, json: false, logDir: 'logs', maxSize: '20MB', maxFiles: 5,
			},
			auth: {
				...this.config.auth,
				apiToken: redacted,
				// aliases for tests
				token: redacted,
			},
		} as AppConfig & { auth: any };
		return JSON.stringify(obj);
	}

	public getSanitizedConfig(): AppConfig {
		const parsed = JSON.parse(this.toJSON());
		return parsed as AppConfig;
	}

	public exportConfigToJson(): string {
		return this.toJSON();
	}

	public toJSONString(): string {
		return this.toJSON();
	}
}

// Factory export expected by tests
export const ConfigFactory = {
	create: (configPath?: string) => ConfigService.initialize(configPath),
	createDevelopmentConfig: () =>
		ConfigService.initialize(undefined).update({
			server: { environment: 'development', host: 'localhost', port: 3000 },
			logging: { level: 'debug' as any },
			security: { enableRateLimit: false },
		}),
	createProductionConfig: () =>
		ConfigService.initialize(undefined).update({
			server: { environment: 'production', host: '0.0.0.0', port: 8080 },
			logging: { level: 'info' as any, json: true },
			security: { enableRateLimit: true },
		}),
	createTestingConfig: () =>
		ConfigService.initialize(undefined).update({
			server: { environment: 'development', host: '127.0.0.1', port: 0 },
			logging: { level: 'error' as any, console: false },
			security: { enableRateLimit: false, enableCors: false },
		}),
};

