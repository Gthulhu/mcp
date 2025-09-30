"use strict";
/**
 * Gthulhu API Client
 *
 * HTTP client for communicating with the Gthulhu scheduler API server.
 * Handles authentication, request validation, error handling, and retry logic.
 */
var __extends = (this && this.__extends) || (function () {
    var extendStatics = function (d, b) {
        extendStatics = Object.setPrototypeOf ||
            ({ __proto__: [] } instanceof Array && function (d, b) { d.__proto__ = b; }) ||
            function (d, b) { for (var p in b) if (Object.prototype.hasOwnProperty.call(b, p)) d[p] = b[p]; };
        return extendStatics(d, b);
    };
    return function (d, b) {
        if (typeof b !== "function" && b !== null)
            throw new TypeError("Class extends value " + String(b) + " is not a constructor or null");
        extendStatics(d, b);
        function __() { this.constructor = d; }
        d.prototype = b === null ? Object.create(b) : (__.prototype = b.prototype, new __());
    };
})();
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.GthulhuApiClient = exports.GthulhuApiError = void 0;
var axios_1 = require("axios");
var SchedulingStrategy_1 = require("../models/SchedulingStrategy");
var GthulhuApiError = /** @class */ (function (_super) {
    __extends(GthulhuApiError, _super);
    function GthulhuApiError(message, statusCode, responseData, originalError) {
        var _this = _super.call(this, message) || this;
        _this.statusCode = statusCode;
        _this.responseData = responseData;
        _this.originalError = originalError;
        _this.name = 'GthulhuApiError';
        return _this;
    }
    return GthulhuApiError;
}(Error));
exports.GthulhuApiError = GthulhuApiError;
var GthulhuApiClient = /** @class */ (function () {
    function GthulhuApiClient(config) {
        this.circuitBreakerState = 'closed';
        this.circuitBreakerFailures = 0;
        this.circuitBreakerThreshold = 5;
        this.circuitBreakerTimeout = 30000; // 30 seconds
        this.config = __assign({ timeout: 5000, maxRetries: 3, retryDelay: 1000, enableLogging: false }, config);
        this.metrics = {
            totalRequests: 0,
            successfulRequests: 0,
            failedRequests: 0,
            retriedRequests: 0,
            averageResponseTime: 0
        };
        this.httpClient = axios_1.default.create({
            baseURL: this.config.baseUrl,
            timeout: this.config.timeout,
            headers: {
                'Authorization': "Bearer ".concat(this.config.apiToken),
                'Content-Type': 'application/json',
                'Accept': 'application/json',
                'User-Agent': 'GthulhuMCP/1.0.0'
            }
        });
        this.setupInterceptors();
    }
    /**
     * Create scheduling strategies via Gthulhu API
     * @param strategies - Array of scheduling strategies to create
     * @returns Promise resolving to API response
     */
    GthulhuApiClient.prototype.createStrategies = function (strategies) {
        return __awaiter(this, void 0, void 0, function () {
            var request, validationResult, response, responseValidation;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        request = { strategies: strategies };
                        validationResult = SchedulingStrategy_1.CreateStrategyRequestSchema.safeParse(request);
                        if (!validationResult.success) {
                            throw new GthulhuApiError("Invalid request data: ".concat(validationResult.error.issues.map(function (i) { return i.message; }).join(', ')), 400);
                        }
                        return [4 /*yield*/, this.makeRequest('POST', '/api/v1/scheduling/strategies', request)];
                    case 1:
                        response = _a.sent();
                        responseValidation = SchedulingStrategy_1.CreateStrategyResponseSchema.safeParse(response.data);
                        if (!responseValidation.success) {
                            throw new GthulhuApiError("Invalid response format: ".concat(responseValidation.error.issues.map(function (i) { return i.message; }).join(', ')), response.status, response.data);
                        }
                        return [2 /*return*/, response.data];
                }
            });
        });
    };
    /**
     * Perform health check against Gthulhu API
     * @returns Promise resolving to health status
     */
    GthulhuApiClient.prototype.healthCheck = function () {
        return __awaiter(this, void 0, void 0, function () {
            var response, error_1;
            return __generator(this, function (_a) {
                switch (_a.label) {
                    case 0:
                        _a.trys.push([0, 2, , 3]);
                        return [4 /*yield*/, this.makeRequest('GET', '/health')];
                    case 1:
                        response = _a.sent();
                        return [2 /*return*/, {
                                healthy: response.data.status === 'ok',
                                timestamp: response.data.timestamp
                            }];
                    case 2:
                        error_1 = _a.sent();
                        return [2 /*return*/, {
                                healthy: false,
                                timestamp: new Date().toISOString()
                            }];
                    case 3: return [2 /*return*/];
                }
            });
        });
    };
    /**
     * Get current API metrics
     * @returns Current metrics object
     */
    GthulhuApiClient.prototype.getMetrics = function () {
        return __assign({}, this.metrics);
    };
    /**
     * Reset API metrics
     */
    GthulhuApiClient.prototype.resetMetrics = function () {
        this.metrics.totalRequests = 0;
        this.metrics.successfulRequests = 0;
        this.metrics.failedRequests = 0;
        this.metrics.retriedRequests = 0;
        this.metrics.averageResponseTime = 0;
        this.metrics.lastRequestTime = undefined;
    };
    /**
     * Update API configuration
     * @param newConfig - New configuration options
     */
    GthulhuApiClient.prototype.updateConfig = function (newConfig) {
        Object.assign(this.config, newConfig);
        // Update axios instance with new config
        if (newConfig.baseUrl) {
            this.httpClient.defaults.baseURL = newConfig.baseUrl;
        }
        if (newConfig.apiToken) {
            this.httpClient.defaults.headers['Authorization'] = "Bearer ".concat(newConfig.apiToken);
        }
        if (newConfig.timeout) {
            this.httpClient.defaults.timeout = newConfig.timeout;
        }
    };
    /**
     * Make HTTP request with retry logic and circuit breaker
     */
    GthulhuApiClient.prototype.makeRequest = function (method, path, data) {
        return __awaiter(this, void 0, void 0, function () {
            var startTime, lastError, attempt, response, responseTime, error_2, axiosError_1, axiosError;
            var _a;
            return __generator(this, function (_b) {
                switch (_b.label) {
                    case 0:
                        // Check circuit breaker
                        if (this.circuitBreakerState === 'open') {
                            if (this.shouldResetCircuitBreaker()) {
                                this.circuitBreakerState = 'half-open';
                            }
                            else {
                                throw new GthulhuApiError('Circuit breaker is open - API unavailable');
                            }
                        }
                        startTime = Date.now();
                        attempt = 0;
                        _b.label = 1;
                    case 1:
                        if (!(attempt <= this.config.maxRetries)) return [3 /*break*/, 7];
                        _b.label = 2;
                    case 2:
                        _b.trys.push([2, 4, , 6]);
                        this.metrics.totalRequests++;
                        this.metrics.lastRequestTime = new Date();
                        if (this.config.enableLogging) {
                            console.log("[GthulhuAPI] ".concat(method, " ").concat(path).concat(attempt > 0 ? " (retry ".concat(attempt, ")") : ''));
                        }
                        return [4 /*yield*/, this.httpClient.request({
                                method: method,
                                url: path,
                                data: data
                            })];
                    case 3:
                        response = _b.sent();
                        responseTime = Date.now() - startTime;
                        this.updateResponseTimeMetrics(responseTime);
                        this.metrics.successfulRequests++;
                        if (attempt > 0) {
                            this.metrics.retriedRequests++;
                        }
                        // Reset circuit breaker on success
                        this.circuitBreakerFailures = 0;
                        this.circuitBreakerState = 'closed';
                        if (this.config.enableLogging) {
                            console.log("[GthulhuAPI] Success: ".concat(response.status, " ").concat(response.statusText));
                        }
                        return [2 /*return*/, response];
                    case 4:
                        error_2 = _b.sent();
                        lastError = error_2;
                        axiosError_1 = error_2;
                        if (this.config.enableLogging) {
                            console.error("[GthulhuAPI] Error on attempt ".concat(attempt + 1, ":"), axiosError_1.message);
                        }
                        // Don't retry for certain error types
                        if (((_a = axiosError_1.response) === null || _a === void 0 ? void 0 : _a.status) && !this.shouldRetry(axiosError_1.response.status)) {
                            return [3 /*break*/, 7];
                        }
                        // Don't retry on last attempt
                        if (attempt === this.config.maxRetries) {
                            return [3 /*break*/, 7];
                        }
                        // Wait before retry
                        return [4 /*yield*/, this.delay(this.config.retryDelay * Math.pow(2, attempt))];
                    case 5:
                        // Wait before retry
                        _b.sent(); // Exponential backoff
                        return [3 /*break*/, 6];
                    case 6:
                        attempt++;
                        return [3 /*break*/, 1];
                    case 7:
                        // Handle final failure
                        this.metrics.failedRequests++;
                        this.handleCircuitBreakerFailure();
                        axiosError = lastError;
                        if (axiosError === null || axiosError === void 0 ? void 0 : axiosError.response) {
                            throw new GthulhuApiError("API request failed: ".concat(axiosError.response.status, " ").concat(axiosError.response.statusText), axiosError.response.status, axiosError.response.data, axiosError);
                        }
                        else if ((axiosError === null || axiosError === void 0 ? void 0 : axiosError.code) === 'ECONNREFUSED') {
                            throw new GthulhuApiError('Connection refused - Gthulhu API server unavailable (ECONNREFUSED)', undefined, undefined, axiosError);
                        }
                        else if ((axiosError === null || axiosError === void 0 ? void 0 : axiosError.code) === 'ECONNABORTED') {
                            throw new GthulhuApiError("Request timeout after ".concat(this.config.timeout, "ms"), undefined, undefined, axiosError);
                        }
                        else {
                            throw new GthulhuApiError("Network error: ".concat((lastError === null || lastError === void 0 ? void 0 : lastError.message) || 'Unknown error'), undefined, undefined, lastError);
                        }
                        return [2 /*return*/];
                }
            });
        });
    };
    /**
     * Setup axios interceptors for logging and error handling
     */
    GthulhuApiClient.prototype.setupInterceptors = function () {
        var _this = this;
        // Request interceptor
        this.httpClient.interceptors.request.use(function (config) {
            var _a;
            if (_this.config.enableLogging) {
                console.log("[GthulhuAPI] Request: ".concat((_a = config.method) === null || _a === void 0 ? void 0 : _a.toUpperCase(), " ").concat(config.url));
            }
            return config;
        }, function (error) {
            if (_this.config.enableLogging) {
                console.error('[GthulhuAPI] Request interceptor error:', error);
            }
            return Promise.reject(error);
        });
        // Response interceptor
        this.httpClient.interceptors.response.use(function (response) {
            if (_this.config.enableLogging) {
                console.log("[GthulhuAPI] Response: ".concat(response.status, " ").concat(response.statusText));
            }
            return response;
        }, function (error) {
            if (_this.config.enableLogging) {
                console.error('[GthulhuAPI] Response interceptor error:', error.message);
            }
            return Promise.reject(error);
        });
    };
    /**
     * Determine if request should be retried based on status code
     */
    GthulhuApiClient.prototype.shouldRetry = function (statusCode) {
        // Retry on server errors and rate limiting
        return statusCode >= 500 || statusCode === 429;
    };
    /**
     * Handle circuit breaker failure
     */
    GthulhuApiClient.prototype.handleCircuitBreakerFailure = function () {
        this.circuitBreakerFailures++;
        this.circuitBreakerLastFailure = new Date();
        if (this.circuitBreakerFailures >= this.circuitBreakerThreshold) {
            this.circuitBreakerState = 'open';
            if (this.config.enableLogging) {
                console.warn('[GthulhuAPI] Circuit breaker opened due to consecutive failures');
            }
        }
    };
    /**
     * Check if circuit breaker should be reset
     */
    GthulhuApiClient.prototype.shouldResetCircuitBreaker = function () {
        if (!this.circuitBreakerLastFailure) {
            return false;
        }
        var timeSinceLastFailure = Date.now() - this.circuitBreakerLastFailure.getTime();
        return timeSinceLastFailure >= this.circuitBreakerTimeout;
    };
    /**
     * Update response time metrics
     */
    GthulhuApiClient.prototype.updateResponseTimeMetrics = function (responseTime) {
        var totalResponses = this.metrics.successfulRequests + this.metrics.failedRequests;
        if (totalResponses === 0) {
            this.metrics.averageResponseTime = responseTime;
        }
        else {
            this.metrics.averageResponseTime =
                (this.metrics.averageResponseTime * (totalResponses - 1) + responseTime) / totalResponses;
        }
    };
    /**
     * Delay execution for specified milliseconds
     */
    GthulhuApiClient.prototype.delay = function (ms) {
        return new Promise(function (resolve) { return setTimeout(resolve, ms); });
    };
    return GthulhuApiClient;
}());
exports.GthulhuApiClient = GthulhuApiClient;
