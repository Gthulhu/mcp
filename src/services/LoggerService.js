"use strict";
/**
 * Logger Service
 *
 * Centralized logging system using Winston with structured logging,
 * multiple transports, and contextual information.
 */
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
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g = Object.create((typeof Iterator === "function" ? Iterator : Object).prototype);
    return g.next = verb(0), g["throw"] = verb(1), g["return"] = verb(2), typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (g && (g = 0, op[0] && (_ = 0)), _) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var __rest = (this && this.__rest) || function (s, e) {
    var t = {};
    for (var p in s) if (Object.prototype.hasOwnProperty.call(s, p) && e.indexOf(p) < 0)
        t[p] = s[p];
    if (s != null && typeof Object.getOwnPropertySymbols === "function")
        for (var i = 0, p = Object.getOwnPropertySymbols(s); i < p.length; i++) {
            if (e.indexOf(p[i]) < 0 && Object.prototype.propertyIsEnumerable.call(s, p[i]))
                t[p[i]] = s[p[i]];
        }
    return t;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.logger = exports.LoggerService = exports.LogLevel = void 0;
var winston_1 = require("winston");
var path_1 = require("path");
/**
 * Log levels configuration
 */
var LogLevel;
(function (LogLevel) {
    LogLevel["ERROR"] = "error";
    LogLevel["WARN"] = "warn";
    LogLevel["INFO"] = "info";
    LogLevel["HTTP"] = "http";
    LogLevel["VERBOSE"] = "verbose";
    LogLevel["DEBUG"] = "debug";
    LogLevel["SILLY"] = "silly";
})(LogLevel || (exports.LogLevel = LogLevel = {}));
/**
 * Logger Service Class
 *
 * Provides structured logging with context support, multiple transports,
 * and proper error handling for the MCP server.
 */
var LoggerService = /** @class */ (function () {
    function LoggerService(config) {
        if (config === void 0) { config = {}; }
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
    LoggerService.getInstance = function (config) {
        if (!LoggerService.instance) {
            LoggerService.instance = new LoggerService(config);
        }
        return LoggerService.instance;
    };
    /**
     * Initialize logger with configuration
     */
    LoggerService.initialize = function (config) {
        LoggerService.instance = new LoggerService(config);
        return LoggerService.instance;
    };
    /**
     * Create Winston logger instance with configured transports
     */
    LoggerService.prototype.createLogger = function () {
        var transports = [];
        // Console transport
        if (this.config.console) {
            transports.push(new winston_1.default.transports.Console({
                level: this.config.level,
                format: this.config.json
                    ? winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json())
                    : winston_1.default.format.combine(winston_1.default.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }), winston_1.default.format.errors({ stack: true }), winston_1.default.format.colorize(), winston_1.default.format.printf(function (_a) {
                        var timestamp = _a.timestamp, level = _a.level, message = _a.message, service = _a.service, meta = __rest(_a, ["timestamp", "level", "message", "service"]);
                        var metaStr = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
                        return "".concat(timestamp, " [").concat(service, "] ").concat(level, ": ").concat(message, " ").concat(metaStr);
                    }))
            }));
        }
        // File transports
        if (this.config.file) {
            // Error log file
            transports.push(new winston_1.default.transports.File({
                filename: path_1.default.join(this.config.logDir, 'error.log'),
                level: 'error',
                format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json()),
                maxsize: this.parseSize(this.config.maxSize),
                maxFiles: this.config.maxFiles,
            }));
            // Combined log file
            transports.push(new winston_1.default.transports.File({
                filename: path_1.default.join(this.config.logDir, 'combined.log'),
                format: winston_1.default.format.combine(winston_1.default.format.timestamp(), winston_1.default.format.errors({ stack: true }), winston_1.default.format.json()),
                maxsize: this.parseSize(this.config.maxSize),
                maxFiles: this.config.maxFiles,
            }));
        }
        return winston_1.default.createLogger({
            level: this.config.level,
            defaultMeta: { service: this.config.service },
            transports: transports,
            exitOnError: false,
        });
    };
    /**
     * Parse size string to bytes
     */
    LoggerService.prototype.parseSize = function (sizeStr) {
        var match = sizeStr.match(/^(\d+)([KMGT]?B?)$/i);
        if (!match)
            return 20 * 1024 * 1024; // Default 20MB
        var size = parseInt(match[1]);
        var unit = match[2].toUpperCase();
        var multipliers = {
            'B': 1,
            'KB': 1024,
            'MB': 1024 * 1024,
            'GB': 1024 * 1024 * 1024,
            'TB': 1024 * 1024 * 1024 * 1024,
        };
        return size * (multipliers[unit] || multipliers['MB']);
    };
    /**
     * Create child logger with context
     */
    LoggerService.prototype.child = function (context) {
        return this.logger.child(context);
    };
    /**
     * Error level logging
     */
    LoggerService.prototype.error = function (message, context, error) {
        this.log(LogLevel.ERROR, message, context, error);
    };
    /**
     * Warning level logging
     */
    LoggerService.prototype.warn = function (message, context) {
        this.log(LogLevel.WARN, message, context);
    };
    /**
     * Info level logging
     */
    LoggerService.prototype.info = function (message, context) {
        this.log(LogLevel.INFO, message, context);
    };
    /**
     * HTTP level logging
     */
    LoggerService.prototype.http = function (message, context) {
        this.log(LogLevel.HTTP, message, context);
    };
    /**
     * Debug level logging
     */
    LoggerService.prototype.debug = function (message, context) {
        this.log(LogLevel.DEBUG, message, context);
    };
    /**
     * Verbose level logging
     */
    LoggerService.prototype.verbose = function (message, context) {
        this.log(LogLevel.VERBOSE, message, context);
    };
    /**
     * Silly level logging
     */
    LoggerService.prototype.silly = function (message, context) {
        this.log(LogLevel.SILLY, message, context);
    };
    /**
     * Generic log method
     */
    LoggerService.prototype.log = function (level, message, context, error) {
        var logData = __assign({ message: message, level: level, timestamp: new Date().toISOString() }, context);
        if (error) {
            logData.error = {
                name: error.name,
                message: error.message,
                stack: error.stack,
            };
        }
        this.logger.log(level, logData);
    };
    /**
     * Log method execution timing
     */
    LoggerService.prototype.time = function (operation, context) {
        var _this = this;
        var startTime = Date.now();
        var requestId = (context === null || context === void 0 ? void 0 : context.requestId) || this.generateRequestId();
        this.debug("Starting operation: ".concat(operation), __assign(__assign({}, context), { requestId: requestId, operation: operation, startTime: startTime }));
        return function () {
            var duration = Date.now() - startTime;
            _this.info("Completed operation: ".concat(operation), __assign(__assign({}, context), { requestId: requestId, operation: operation, duration: duration }));
        };
    };
    /**
     * Log API request/response
     */
    LoggerService.prototype.logApiCall = function (method, url, statusCode, duration, context) {
        var level = statusCode && statusCode >= 400 ? LogLevel.ERROR : LogLevel.HTTP;
        this.log(level, "API ".concat(method, " ").concat(url), __assign(__assign({}, context), { method: method, url: url, statusCode: statusCode, duration: duration }));
    };
    /**
     * Log strategy operations
     */
    LoggerService.prototype.logStrategyOperation = function (operation, strategyType, labelsText, success, context) {
        var level = success ? LogLevel.INFO : LogLevel.ERROR;
        this.log(level, "Strategy ".concat(operation, ": ").concat(strategyType), __assign(__assign({}, context), { operation: operation, strategyType: strategyType, labelsText: labelsText, success: success }));
    };
    /**
     * Generate unique request ID
     */
    LoggerService.prototype.generateRequestId = function () {
        return "req_".concat(Date.now(), "_").concat(Math.random().toString(36).substr(2, 9));
    };
    /**
     * Get current logger configuration
     */
    LoggerService.prototype.getConfig = function () {
        return __assign({}, this.config);
    };
    /**
     * Update log level at runtime
     */
    LoggerService.prototype.setLevel = function (level) {
        this.config.level = level;
        this.logger.level = level;
        this.info("Log level changed to: ".concat(level));
    };
    /**
     * Create metrics logger for performance monitoring
     */
    LoggerService.prototype.metrics = function () {
        var _this = this;
        return {
            requestCount: function (context) {
                _this.info('Request received', __assign(__assign({}, context), { metric: 'request_count' }));
            },
            responseTime: function (duration, context) {
                _this.info('Response time recorded', __assign(__assign({}, context), { metric: 'response_time', duration: duration }));
            },
            errorCount: function (error, context) {
                _this.error('Error occurred', context, error);
            },
        };
    };
    /**
     * Flush all transports (useful for testing)
     */
    LoggerService.prototype.flush = function () {
        return __awaiter(this, void 0, void 0, function () {
            return __generator(this, function (_a) {
                return [2 /*return*/, new Promise(function (resolve) {
                        // Give time for async log writes to complete
                        setTimeout(resolve, 100);
                    })];
            });
        });
    };
    /**
     * Close all transports
     */
    LoggerService.prototype.close = function () {
        this.logger.close();
    };
    return LoggerService;
}());
exports.LoggerService = LoggerService;
// Export default instance for convenience
exports.logger = LoggerService.getInstance();
