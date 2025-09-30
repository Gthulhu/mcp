"use strict";
/**
 * Time Conversion Service
 *
 * This service converts human-readable time formats to microseconds
 * for use with the Gthulhu API's execution_time_ns field.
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.TimeConverterService = exports.TimeConversionError = void 0;
var TimeConversionError = /** @class */ (function (_super) {
    __extends(TimeConversionError, _super);
    function TimeConversionError(message, originalTime) {
        var _this = _super.call(this, message) || this;
        _this.originalTime = originalTime;
        _this.name = 'TimeConversionError';
        return _this;
    }
    return TimeConversionError;
}(Error));
exports.TimeConversionError = TimeConversionError;
/**
 * Time Conversion Service
 *
 * Supports conversion from various time formats to microseconds:
 * - Seconds: "1s", "5sec", "10seconds"
 * - Milliseconds: "1ms", "100msec", "500milliseconds"
 * - Microseconds: "1us", "1μs", "1000usec", "500microseconds"
 * - Nanoseconds: "1000ns", "5000nsec", "1000000nanoseconds"
 */
var TimeConverterService = /** @class */ (function () {
    function TimeConverterService() {
    }
    /**
     * Convert human-readable time to microseconds
     * @param timeString - Time string to convert (e.g., "5ms", "1.5s")
     * @returns Converted time in microseconds
     * @throws TimeConversionError if conversion fails
     */
    TimeConverterService.convertToMicroseconds = function (timeString) {
        var result = this.parseTimeString(timeString);
        var factor = this.getConversionFactor(result.unit);
        var microseconds = Math.round(result.value * factor);
        return microseconds;
    };
    /**
     * Parse a time string and extract the numeric value and unit
     * @param timeString - The time string to parse
     * @returns An object containing the numeric value and unit
     * @throws TimeConversionError if the format is invalid
     */
    TimeConverterService.parseTimeString = function (timeString) {
        var trimmed = timeString.trim();
        var match = trimmed.match(this.TIME_REGEX);
        if (!match) {
            throw new TimeConversionError('Invalid time format', timeString);
        }
        var value = parseFloat(match[1]);
        var unit = match[2].toLowerCase();
        if (isNaN(value)) {
            throw new TimeConversionError('Invalid numeric value', timeString);
        }
        if (value < 0) {
            throw new TimeConversionError('Time values must be positive', timeString);
        }
        return { value: value, unit: unit };
    };
    /**
     * Get conversion factor for a time unit
     * @param unit - Time unit string
     * @returns Conversion factor to microseconds
     * @throws TimeConversionError if unit is not supported
     */
    TimeConverterService.getConversionFactor = function (unit) {
        var normalizedUnit = unit.toLowerCase();
        var factor = this.CONVERSION_FACTORS[normalizedUnit];
        if (factor === undefined) {
            throw new TimeConversionError("Unsupported time unit: ".concat(unit), unit);
        }
        return factor;
    };
    /**
     * Check if a string represents a valid time format
     * @param timeString - String to check
     * @returns True if valid time format
     */
    TimeConverterService.isValidTimeFormat = function (timeString) {
        try {
            this.parseTimeString(timeString);
            return true;
        }
        catch (error) {
            return false;
        }
    };
    /**
     * Get all supported time units
     * @returns Array of supported time unit strings
     */
    TimeConverterService.getSupportedUnits = function () {
        return Object.keys(this.CONVERSION_FACTORS);
    };
    /**
     * Convert microseconds back to human-readable format
     * @param microseconds - Time in microseconds
     * @param preferredUnit - Preferred unit for display (default: auto-detect)
     * @returns Human-readable time string
     */
    TimeConverterService.formatMicroseconds = function (microseconds, preferredUnit) {
        if (microseconds < 0) {
            throw new TimeConversionError('Microseconds must be positive', microseconds.toString());
        }
        if (!isFinite(microseconds)) {
            throw new TimeConversionError('Microseconds must be finite', microseconds.toString());
        }
        // Auto-detect best unit if not specified
        var unit = preferredUnit;
        if (!unit) {
            if (microseconds < 1) {
                unit = 'ns';
            }
            else if (microseconds < 1000) {
                unit = 'us';
            }
            else if (microseconds < 1000000) {
                unit = 'ms';
            }
            else {
                unit = 's';
            }
        }
        // Convert to the target unit
        var value;
        switch (unit) {
            case 'ns':
                value = microseconds * 1000;
                break;
            case 'us':
                value = microseconds;
                break;
            case 'ms':
                value = microseconds / 1000;
                break;
            case 's':
                value = microseconds / 1000000;
                break;
            default:
                throw new TimeConversionError("Invalid unit for formatting: ".concat(unit), unit);
        }
        // Format the value (remove unnecessary decimals)
        var formattedValue = value % 1 === 0 ? value.toString() : value.toFixed(3).replace(/\.?0+$/, '');
        return "".concat(formattedValue).concat(unit);
    };
    /**
     * Batch convert multiple time strings
     * @param timeStrings - Array of time strings to convert
     * @returns Array of conversion results
     */
    TimeConverterService.batchConvert = function (timeStrings) {
        var _this = this;
        return timeStrings.map(function (timeString) {
            try {
                var parsed = _this.parseTimeString(timeString);
                var factor = _this.getConversionFactor(parsed.unit);
                var microseconds = Math.round(parsed.value * factor);
                return {
                    originalTime: timeString,
                    microseconds: microseconds,
                    unit: parsed.unit,
                    value: parsed.value
                };
            }
            catch (error) {
                // Re-throw with context about which string failed
                if (error instanceof TimeConversionError) {
                    throw new TimeConversionError("Batch conversion failed for \"".concat(timeString, "\": ").concat(error.message), timeString);
                }
                throw error;
            }
        });
    };
    /**
     * Compare two time strings
     * @param time1 - First time string
     * @param time2 - Second time string
     * @returns -1 if time1 < time2, 0 if equal, 1 if time1 > time2
     */
    TimeConverterService.compareTimeStrings = function (time1, time2) {
        var microseconds1 = this.convertToMicroseconds(time1);
        var microseconds2 = this.convertToMicroseconds(time2);
        if (microseconds1 < microseconds2)
            return -1;
        if (microseconds1 > microseconds2)
            return 1;
        return 0;
    };
    /**
     * Validate time string for common edge cases
     * @param timeString - Time string to validate
     * @returns Validation result with details
     */
    TimeConverterService.validateTimeString = function (timeString) {
        var warnings = [];
        try {
            var microseconds = this.convertToMicroseconds(timeString);
            // Add warnings for potential issues
            if (microseconds === 0) {
                warnings.push('Zero time value may not be meaningful for scheduling');
            }
            if (microseconds > 1000000000) { // > 1000 seconds
                warnings.push('Very large time value may cause performance issues');
            }
            var parsed = this.parseTimeString(timeString);
            if (parsed.value < 1 && parsed.unit !== 'ns') {
                warnings.push('Fractional time values may be rounded');
            }
            return {
                isValid: true,
                warnings: warnings.length > 0 ? warnings : undefined
            };
        }
        catch (error) {
            return {
                isValid: false,
                error: error instanceof TimeConversionError ? error.message : 'Unknown validation error'
            };
        }
    };
    // Time unit conversion factors to microseconds
    TimeConverterService.CONVERSION_FACTORS = {
        // Nanoseconds to microseconds (divide by 1000)
        nanoseconds: 1 / 1000,
        nanosecond: 1 / 1000,
        nsec: 1 / 1000,
        nsecs: 1 / 1000,
        ns: 1 / 1000,
        // Microseconds (base unit)
        microseconds: 1,
        microsecond: 1,
        usec: 1,
        usecs: 1,
        us: 1,
        μs: 1, // Greek letter mu
        // Milliseconds to microseconds
        milliseconds: 1000,
        millisecond: 1000,
        msec: 1000,
        msecs: 1000,
        ms: 1000,
        // Seconds to microseconds
        seconds: 1000000,
        second: 1000000,
        sec: 1000000,
        secs: 1000000,
        s: 1000000,
    };
    // Combined regex pattern for all time units (including negative numbers for proper error handling)
    TimeConverterService.TIME_REGEX = /^(-?[0-9]*\.?[0-9]+)\s*(nanoseconds?|microseconds?|milliseconds?|seconds?|nsecs?|usecs?|msecs?|secs?|ns|us|μs|ms|s|sec)$/i;
    return TimeConverterService;
}());
exports.TimeConverterService = TimeConverterService;
