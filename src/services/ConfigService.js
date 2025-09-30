"use strict";
var __assign = (this && this.__assign) || function () {
    __assign = Object.assign || function(t) {
        for (var s, i = 1, n = arguments.length; i < n; i++) {
            s = arguments[i];
            for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p))
                t[p] = s[p];
        }
        return t;
    };
    return __assign.apply(this, arguments);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConfigFactory = exports.ConfigService = exports.ConfigSchema = exports.LoggingSchema = exports.SecuritySchema = exports.McpSchema = exports.AuthSchema = exports.GthulhuApiSchema = exports.ServerSchema = void 0;
var fs_1 = require("fs");
var path_1 = require("path");
var zod_1 = require("zod");
// Schemas
exports.ServerSchema = zod_1.z.object({
    environment: zod_1.z.enum(['development', 'staging', 'production']),
    host: zod_1.z.string().default('localhost').optional(),
    port: zod_1.z.number().int().min(0).optional(),
});
exports.GthulhuApiSchema = zod_1.z.object({
    baseUrl: zod_1.z.string().url(),
    timeout: zod_1.z.number().int().positive().optional(),
    maxRetries: zod_1.z.number().int().min(0).optional(),
    retryDelay: zod_1.z.number().int().min(0).optional(),
    logging: zod_1.z.boolean().optional(),
});
exports.AuthSchema = zod_1.z.object({
    // Make optional to allow tests/config templates without token
    apiToken: zod_1.z.string().optional(),
    // Compatibility fields used in some tests
    type: zod_1.z.enum(['bearer']).default('bearer'),
    headerName: zod_1.z.string().default('Authorization'),
    // alias field used in tests when sanitized
    token: zod_1.z.string().optional(),
});
exports.McpSchema = zod_1.z.object({
    debug: zod_1.z.boolean().optional(),
    timeout: zod_1.z.number().int().positive().optional(),
    // Optional name for identification (compat with tests)
    name: zod_1.z.string().default('gthulhu-mcp-server').optional(),
});
exports.SecuritySchema = zod_1.z.object({
    allowOrigins: zod_1.z.array(zod_1.z.string()).optional(),
    enableCors: zod_1.z.boolean().default(true).optional(),
    enableRateLimit: zod_1.z.boolean().default(false).optional(),
});
exports.LoggingSchema = zod_1.z.object({
    level: zod_1.z.enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly']).default('info').optional(),
    console: zod_1.z.boolean().optional(),
    file: zod_1.z.boolean().optional(),
    json: zod_1.z.boolean().optional(),
    logDir: zod_1.z.string().optional(),
    maxSize: zod_1.z.string().optional(),
    maxFiles: zod_1.z.number().int().min(1).optional(),
});
exports.ConfigSchema = zod_1.z.object({
    server: exports.ServerSchema,
    gthulhuApi: exports.GthulhuApiSchema,
    auth: exports.AuthSchema,
    mcp: exports.McpSchema,
    security: exports.SecuritySchema,
    logging: exports.LoggingSchema,
});
function bool(v) {
    return v === undefined ? undefined : /^(1|true|yes|on)$/i.test(v);
}
function int(v) {
    return v === undefined ? undefined : Number.parseInt(v, 10);
}
var ConfigService = /** @class */ (function () {
    function ConfigService(config, filePath) {
        this.config = config;
        this.filePath = filePath;
    }
    // Singleton accessors
    ConfigService.getInstance = function () {
        if (!this.instance) {
            this.instance = this.initialize();
        }
        return this.instance;
    };
    ConfigService.initialize = function (configPath) {
        var _a = this.loadConfig(configPath), config = _a.config, filePath = _a.filePath;
        this.instance = new ConfigService(config, filePath);
        return this.instance;
    };
    // Load from file + env and validate
    ConfigService.loadConfig = function (configPath) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16, _17, _18, _19, _20, _21, _22, _23;
        var env = process.env;
        var defaultPath = path_1.default.join(process.cwd(), 'config', 'config.json');
        var filePath = configPath || env.GTHULHU_MCP_CONFIG || (fs_1.default.existsSync(defaultPath) ? defaultPath : undefined);
        var fileJson = {};
        if (filePath && fs_1.default.existsSync(filePath)) {
            try {
                var raw = fs_1.default.readFileSync(filePath, 'utf8');
                fileJson = JSON.parse(raw);
            }
            catch (e) {
                // Malformed file should not crash; proceed with env/defaults
                fileJson = {};
            }
        }
        var merged = {
            server: {
                environment: env.GTHULHU_ENV || ((_a = fileJson.server) === null || _a === void 0 ? void 0 : _a.environment) || 'development',
                host: env.GTHULHU_MCP_HOST || ((_b = fileJson.server) === null || _b === void 0 ? void 0 : _b.host) || 'localhost',
                port: (_e = (_c = int(env.GTHULHU_MCP_PORT)) !== null && _c !== void 0 ? _c : (_d = fileJson.server) === null || _d === void 0 ? void 0 : _d.port) !== null && _e !== void 0 ? _e : 3000,
            },
            gthulhuApi: {
                baseUrl: env.GTHULHU_API_URL || ((_f = fileJson.gthulhuApi) === null || _f === void 0 ? void 0 : _f.baseUrl) || 'http://localhost:8080',
                timeout: (_j = (_g = int(env.GTHULHU_API_TIMEOUT)) !== null && _g !== void 0 ? _g : (_h = fileJson.gthulhuApi) === null || _h === void 0 ? void 0 : _h.timeout) !== null && _j !== void 0 ? _j : 5000,
                maxRetries: (_m = (_k = int(env.GTHULHU_API_MAX_RETRIES)) !== null && _k !== void 0 ? _k : (_l = fileJson.gthulhuApi) === null || _l === void 0 ? void 0 : _l.maxRetries) !== null && _m !== void 0 ? _m : 3,
                retryDelay: (_q = (_o = int(env.GTHULHU_API_RETRY_DELAY)) !== null && _o !== void 0 ? _o : (_p = fileJson.gthulhuApi) === null || _p === void 0 ? void 0 : _p.retryDelay) !== null && _q !== void 0 ? _q : 1000,
                logging: (_t = (_r = bool(env.GTHULHU_API_LOGGING)) !== null && _r !== void 0 ? _r : (_s = fileJson.gthulhuApi) === null || _s === void 0 ? void 0 : _s.logging) !== null && _t !== void 0 ? _t : false,
            },
            auth: {
                apiToken: env.GTHULHU_AUTH_TOKEN || env.GTHULHU_API_TOKEN || ((_u = fileJson.auth) === null || _u === void 0 ? void 0 : _u.apiToken),
                type: 'bearer',
                headerName: 'Authorization',
            },
            mcp: {
                debug: (_x = (_v = bool(env.GTHULHU_MCP_DEBUG)) !== null && _v !== void 0 ? _v : (_w = fileJson.mcp) === null || _w === void 0 ? void 0 : _w.debug) !== null && _x !== void 0 ? _x : false,
                timeout: (_0 = (_y = int(env.GTHULHU_MCP_TIMEOUT)) !== null && _y !== void 0 ? _y : (_z = fileJson.mcp) === null || _z === void 0 ? void 0 : _z.timeout) !== null && _0 !== void 0 ? _0 : 30000,
                name: env.GTHULHU_MCP_NAME || ((_1 = fileJson.mcp) === null || _1 === void 0 ? void 0 : _1.name) || 'gthulhu-mcp-server',
            },
            security: {
                allowOrigins: (env.GTHULHU_ALLOW_ORIGINS ? env.GTHULHU_ALLOW_ORIGINS.split(',').map(function (s) { return s.trim(); }) : undefined) || ((_2 = fileJson.security) === null || _2 === void 0 ? void 0 : _2.allowOrigins),
                enableCors: (_5 = (_3 = bool(env.GTHULHU_ENABLE_CORS)) !== null && _3 !== void 0 ? _3 : (_4 = fileJson.security) === null || _4 === void 0 ? void 0 : _4.enableCors) !== null && _5 !== void 0 ? _5 : true,
                enableRateLimit: (_8 = (_6 = bool(env.GTHULHU_ENABLE_RATELIMIT)) !== null && _6 !== void 0 ? _6 : (_7 = fileJson.security) === null || _7 === void 0 ? void 0 : _7.enableRateLimit) !== null && _8 !== void 0 ? _8 : false,
            },
            logging: {
                level: env.GTHULHU_LOG_LEVEL || ((_9 = fileJson.logging) === null || _9 === void 0 ? void 0 : _9.level) || 'info',
                console: (_12 = (_10 = bool(env.GTHULHU_LOG_CONSOLE)) !== null && _10 !== void 0 ? _10 : (_11 = fileJson.logging) === null || _11 === void 0 ? void 0 : _11.console) !== null && _12 !== void 0 ? _12 : true,
                file: (_15 = (_13 = bool(env.GTHULHU_LOG_FILE)) !== null && _13 !== void 0 ? _13 : (_14 = fileJson.logging) === null || _14 === void 0 ? void 0 : _14.file) !== null && _15 !== void 0 ? _15 : true,
                json: (_18 = (_16 = bool(env.GTHULHU_LOG_JSON)) !== null && _16 !== void 0 ? _16 : (_17 = fileJson.logging) === null || _17 === void 0 ? void 0 : _17.json) !== null && _18 !== void 0 ? _18 : false,
                logDir: env.GTHULHU_LOG_DIR || ((_19 = fileJson.logging) === null || _19 === void 0 ? void 0 : _19.logDir) || 'logs',
                maxSize: env.GTHULHU_LOG_MAX_SIZE || ((_20 = fileJson.logging) === null || _20 === void 0 ? void 0 : _20.maxSize) || '20MB',
                maxFiles: (_23 = (_21 = int(env.GTHULHU_LOG_MAX_FILES)) !== null && _21 !== void 0 ? _21 : (_22 = fileJson.logging) === null || _22 === void 0 ? void 0 : _22.maxFiles) !== null && _23 !== void 0 ? _23 : 5,
            },
        };
        try {
            var validated = exports.ConfigSchema.parse(merged);
            return { config: validated, filePath: filePath };
        }
        catch (error) {
            var issues = error.issues || error.errors;
            throw new Error("Configuration validation failed: ".concat(JSON.stringify(issues, null, 2)));
        }
    };
    // Accessors
    ConfigService.prototype.getConfig = function () {
        return this.config;
    };
    ConfigService.prototype.server = function () { return this.config.server; };
    ConfigService.prototype.gthulhuApi = function () { return this.config.gthulhuApi; };
    ConfigService.prototype.auth = function () { return this.config.auth; };
    ConfigService.prototype.mcp = function () { return this.config.mcp; };
    ConfigService.prototype.security = function () { return this.config.security; };
    ConfigService.prototype.logging = function () { return this.config.logging; };
    // Backwards-compatible getters expected by tests
    ConfigService.prototype.getServerConfig = function () { return this.server(); };
    ConfigService.prototype.getGthulhuApiConfig = function () { return this.gthulhuApi(); };
    ConfigService.prototype.getAuthConfig = function () { return this.auth(); };
    ConfigService.prototype.getLoggingConfig = function () { return this.logging(); };
    ConfigService.prototype.getMcpConfig = function () { return this.mcp(); };
    ConfigService.prototype.getSecurityConfig = function () { return this.security(); };
    // Update config with partial and revalidate
    ConfigService.prototype.update = function (partial) {
        // Normalize auth token alias
        var normalizedPartial = __assign({}, partial);
        if (normalizedPartial.auth && normalizedPartial.auth.token && !normalizedPartial.auth.apiToken) {
            normalizedPartial.auth.apiToken = normalizedPartial.auth.token;
        }
        var next = __assign(__assign(__assign({}, this.config), normalizedPartial), { server: __assign(__assign({}, this.config.server), normalizedPartial.server), gthulhuApi: __assign(__assign({}, this.config.gthulhuApi), normalizedPartial.gthulhuApi), auth: __assign(__assign({}, this.config.auth), normalizedPartial.auth), mcp: __assign(__assign({}, this.config.mcp), normalizedPartial.mcp), security: __assign(__assign({}, this.config.security), normalizedPartial.security), logging: __assign(__assign({}, this.config.logging), normalizedPartial.logging) });
        var validated = exports.ConfigSchema.safeParse(next);
        if (!validated.success) {
            var issues = validated.error.issues.map(function (i) { return "".concat(i.path.join('.'), ": ").concat(i.message); }).join('; ');
            throw new Error("Configuration validation failed: ".concat(issues));
        }
        this.config = validated.data;
        return this.config;
    };
    // Methods expected by tests
    ConfigService.prototype.validateConfig = function (configInput) {
        var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q, _r, _s, _t, _u, _v, _w, _x, _y, _z, _0, _1, _2, _3, _4, _5, _6, _7, _8, _9, _10, _11, _12, _13, _14, _15, _16;
        // Normalize input to our schema shape
        var normalized = {
            server: {
                environment: ((_a = configInput === null || configInput === void 0 ? void 0 : configInput.server) === null || _a === void 0 ? void 0 : _a.environment) || 'development',
                host: ((_b = configInput === null || configInput === void 0 ? void 0 : configInput.server) === null || _b === void 0 ? void 0 : _b.host) || 'localhost',
                port: (_d = (_c = configInput === null || configInput === void 0 ? void 0 : configInput.server) === null || _c === void 0 ? void 0 : _c.port) !== null && _d !== void 0 ? _d : 3000,
            },
            gthulhuApi: {
                baseUrl: ((_e = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _e === void 0 ? void 0 : _e.baseUrl) || 'http://localhost:8080',
                timeout: (_g = (_f = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _f === void 0 ? void 0 : _f.timeout) !== null && _g !== void 0 ? _g : 5000,
                maxRetries: (_l = (_j = (_h = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _h === void 0 ? void 0 : _h.maxRetries) !== null && _j !== void 0 ? _j : (_k = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _k === void 0 ? void 0 : _k.retryAttempts) !== null && _l !== void 0 ? _l : 3,
                retryDelay: (_o = (_m = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _m === void 0 ? void 0 : _m.retryDelay) !== null && _o !== void 0 ? _o : 1000,
                logging: (_q = (_p = configInput === null || configInput === void 0 ? void 0 : configInput.gthulhuApi) === null || _p === void 0 ? void 0 : _p.logging) !== null && _q !== void 0 ? _q : false,
            },
            auth: {
                apiToken: ((_r = configInput === null || configInput === void 0 ? void 0 : configInput.auth) === null || _r === void 0 ? void 0 : _r.apiToken) || ((_s = configInput === null || configInput === void 0 ? void 0 : configInput.auth) === null || _s === void 0 ? void 0 : _s.token) || 'placeholder-token',
                type: ((_t = configInput === null || configInput === void 0 ? void 0 : configInput.auth) === null || _t === void 0 ? void 0 : _t.type) || 'bearer',
                headerName: ((_u = configInput === null || configInput === void 0 ? void 0 : configInput.auth) === null || _u === void 0 ? void 0 : _u.headerName) || 'Authorization',
                token: (_v = configInput === null || configInput === void 0 ? void 0 : configInput.auth) === null || _v === void 0 ? void 0 : _v.token,
            },
            mcp: {
                debug: (_x = (_w = configInput === null || configInput === void 0 ? void 0 : configInput.mcp) === null || _w === void 0 ? void 0 : _w.debug) !== null && _x !== void 0 ? _x : false,
                timeout: (_z = (_y = configInput === null || configInput === void 0 ? void 0 : configInput.mcp) === null || _y === void 0 ? void 0 : _y.timeout) !== null && _z !== void 0 ? _z : 30000,
                name: ((_0 = configInput === null || configInput === void 0 ? void 0 : configInput.mcp) === null || _0 === void 0 ? void 0 : _0.name) || 'gthulhu-mcp-server',
            },
            security: {
                allowOrigins: (_1 = configInput === null || configInput === void 0 ? void 0 : configInput.security) === null || _1 === void 0 ? void 0 : _1.allowOrigins,
                enableCors: (_3 = (_2 = configInput === null || configInput === void 0 ? void 0 : configInput.security) === null || _2 === void 0 ? void 0 : _2.enableCors) !== null && _3 !== void 0 ? _3 : true,
                enableRateLimit: (_5 = (_4 = configInput === null || configInput === void 0 ? void 0 : configInput.security) === null || _4 === void 0 ? void 0 : _4.enableRateLimit) !== null && _5 !== void 0 ? _5 : false,
            },
            logging: {
                level: ((_6 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _6 === void 0 ? void 0 : _6.level) || 'info',
                console: (_8 = (_7 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _7 === void 0 ? void 0 : _7.console) !== null && _8 !== void 0 ? _8 : true,
                file: (_10 = (_9 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _9 === void 0 ? void 0 : _9.file) !== null && _10 !== void 0 ? _10 : true,
                json: (_12 = (_11 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _11 === void 0 ? void 0 : _11.json) !== null && _12 !== void 0 ? _12 : false,
                logDir: ((_13 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _13 === void 0 ? void 0 : _13.logDir) || 'logs',
                maxSize: ((_14 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _14 === void 0 ? void 0 : _14.maxSize) || '20MB',
                maxFiles: (_16 = (_15 = configInput === null || configInput === void 0 ? void 0 : configInput.logging) === null || _15 === void 0 ? void 0 : _15.maxFiles) !== null && _16 !== void 0 ? _16 : 5,
            },
        };
        var result = exports.ConfigSchema.safeParse(normalized);
        if (result.success) {
            return { valid: true };
        }
        return { valid: false, errors: result.error.issues.map(function (i) { return "".concat(i.path.join('.'), ": ").concat(i.message); }) };
    };
    ConfigService.prototype.updateConfig = function (partial) {
        return this.update(partial);
    };
    // Persistence
    ConfigService.prototype.saveToFile = function (filePath) {
        var outPath = filePath || this.filePath || path_1.default.join(process.cwd(), 'config', 'config.json');
        var dir = path_1.default.dirname(outPath);
        if (!fs_1.default.existsSync(dir))
            fs_1.default.mkdirSync(dir, { recursive: true });
        // toJSON returns a string; write directly
        fs_1.default.writeFileSync(outPath, this.toJSON(), 'utf8');
        this.filePath = outPath;
    };
    ConfigService.prototype.saveConfig = function (filePath) {
        this.saveToFile(filePath);
    };
    ConfigService.prototype.reloadConfig = function () {
        var currentPath = this.filePath;
        var config = ConfigService.loadConfig(currentPath).config;
        this.config = config;
    };
    // Sanitize sensitive data for serialization (returns JSON string as tests expect JSON.parse on return value)
    ConfigService.prototype.toJSON = function () {
        var redacted = this.config.auth.apiToken ? '***REDACTED***' : '';
        var obj = __assign(__assign({}, this.config), { logging: this.config.logging || {
                level: 'info', console: true, file: true, json: false, logDir: 'logs', maxSize: '20MB', maxFiles: 5,
            }, auth: __assign(__assign({}, this.config.auth), { apiToken: redacted, 
                // aliases for tests
                token: redacted }) });
        return JSON.stringify(obj);
    };
    ConfigService.prototype.getSanitizedConfig = function () {
        var parsed = JSON.parse(this.toJSON());
        return parsed;
    };
    ConfigService.prototype.exportConfigToJson = function () {
        return this.toJSON();
    };
    ConfigService.prototype.toJSONString = function () {
        return this.toJSON();
    };
    return ConfigService;
}());
exports.ConfigService = ConfigService;
// Factory export expected by tests
exports.ConfigFactory = {
    create: function (configPath) { return ConfigService.initialize(configPath); },
    createDevelopmentConfig: function () {
        return ConfigService.initialize(undefined).update({
            server: { environment: 'development', host: 'localhost', port: 3000 },
            logging: { level: 'debug' },
            security: { enableRateLimit: false },
        });
    },
    createProductionConfig: function () {
        return ConfigService.initialize(undefined).update({
            server: { environment: 'production', host: '0.0.0.0', port: 8080 },
            logging: { level: 'info', json: true },
            security: { enableRateLimit: true },
        });
    },
    createTestingConfig: function () {
        return ConfigService.initialize(undefined).update({
            server: { environment: 'development', host: '127.0.0.1', port: 0 },
            logging: { level: 'error', console: false },
            security: { enableRateLimit: false, enableCors: false },
        });
    },
};
