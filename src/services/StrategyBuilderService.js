"use strict";
/**
 * Strategy Builder Service
 *
 * Combines label parsing and time conversion to create structured
 * Gthulhu API payloads from natural language instructions.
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.StrategyBuilderService = void 0;
var SchedulingStrategy_1 = require("../models/SchedulingStrategy");
var LabelParserService_1 = require("./LabelParserService");
var TimeConverterService_1 = require("./TimeConverterService");
/**
 * Strategy Builder Service
 *
 * Orchestrates the conversion of natural language instructions into
 * structured Gthulhu API payloads by combining:
 * - Label parsing for pod selectors
 * - Time conversion for execution limits
 * - Strategy type detection and parameter building
 */
var StrategyBuilderService = /** @class */ (function () {
    function StrategyBuilderService() {
    }
    /**
     * Build a complete scheduling strategy from natural language instruction
     *
     * @param instruction - Natural language instruction
     * @returns Built strategy with metadata
     * @throws Error if instruction cannot be parsed or is invalid
     */
    StrategyBuilderService.buildStrategy = function (instruction) {
        // Validate input
        if (!instruction || instruction.trim().length === 0) {
            throw new Error('Instruction cannot be empty');
        }
        // Parse labels from instruction
        var parsedLabelMap = LabelParserService_1.LabelParserService.extractLabelMap(instruction);
        var parsedLabels = Object.entries(parsedLabelMap).map(function (_a) {
            var key = _a[0], value = _a[1];
            return ({ key: key, value: value });
        });
        if (parsedLabels.length === 0) {
            throw new Error('No valid pod labels found in instruction. Please include labels like "app=nginx" or "tier=frontend,app=web"');
        }
        // Parse strategy type and parameters
        var strategyInfo = this.parseStrategyFromInstruction(instruction);
        // Build selector object
        var selector = parsedLabels.reduce(function (acc, label) {
            acc[label.key] = label.value;
            return acc;
        }, {});
        // Generate strategy name
        var strategyName = SchedulingStrategy_1.StrategyNameGenerator.generateDescriptiveName(strategyInfo.type, selector // selector is already Record<string, string>
        );
        // Build base strategy
        var baseStrategy = {
            name: strategyName,
            selector: selector,
            created_at: new Date().toISOString(),
        };
        // Build strategy based on type
        var strategy;
        if (strategyInfo.type === 'priority') {
            strategy = __assign(__assign({}, baseStrategy), { strategy_type: 'priority', time_slice_us: 0, vruntime_boost: strategyInfo.parameters.vruntime_boost });
        }
        else if (strategyInfo.type === 'time_slice') {
            strategy = __assign(__assign({}, baseStrategy), { strategy_type: 'time_slice', time_slice_us: strategyInfo.parameters.time_slice_us, vruntime_boost: 0 });
        }
        else { // priority_time_slice
            strategy = __assign(__assign({}, baseStrategy), { strategy_type: 'priority_time_slice', time_slice_us: strategyInfo.parameters.time_slice_us, vruntime_boost: strategyInfo.parameters.vruntime_boost });
        }
        // Validate the built strategy
        (0, SchedulingStrategy_1.validateSchedulingStrategy)(strategy);
        // Format labels text for response
        var labelsText = parsedLabels.map(function (l) { return "".concat(l.key, "=").concat(l.value); }).join(',');
        return {
            strategy: strategy,
            labelsText: labelsText,
            strategyType: strategyInfo.type,
            timeString: strategyInfo.timeString,
        };
    };
    /**
     * Build multiple strategies from an array of instructions
     *
     * @param instructions - Array of natural language instructions
     * @returns Array of built strategies
     */
    StrategyBuilderService.buildStrategies = function (instructions) {
        var _this = this;
        if (!instructions || instructions.length === 0) {
            throw new Error('Instructions array cannot be empty');
        }
        return instructions.map(function (instruction) { return _this.buildStrategy(instruction); });
    };
    /**
     * Create a Gthulhu API request from natural language instruction
     *
     * @param instruction - Natural language instruction
     * @returns API request payload
     */
    StrategyBuilderService.buildApiRequest = function (instruction) {
        var result = this.buildStrategy(instruction);
        return [result.strategy];
    };
    /**
     * Create a Gthulhu API request from multiple instructions
     *
     * @param instructions - Array of natural language instructions
     * @returns API request payload with multiple strategies
     */
    StrategyBuilderService.buildMultiApiRequest = function (instructions) {
        var results = this.buildStrategies(instructions);
        return results.map(function (result) { return result.strategy; });
    };
    /**
     * Parse strategy type and parameters from instruction text
     *
     * @private
     * @param instruction - Natural language instruction
     * @returns Parsed strategy information
     */
    StrategyBuilderService.parseStrategyFromInstruction = function (instruction) {
        var lowerInstruction = instruction.toLowerCase();
        // Check for time-related keywords and extract time value
        var timePattern = /(?:limit|set|execution|time|timeout|duration).*?(\d+(?:\.\d+)?)\s*(ns|us|μs|ms|s|nanoseconds?|microseconds?|milliseconds?|seconds?|nsecs?|usecs?|msecs?|secs?)/i;
        var timeMatch = instruction.match(timePattern);
        // Check for priority-related keywords
        var hasPriority = /(?:priority|prioritize|urgent|high.?priority|boost|important)/i.test(instruction);
        var timeString;
        var microseconds = 0;
        if (timeMatch) {
            timeString = "".concat(timeMatch[1]).concat(timeMatch[2]);
            try {
                microseconds = TimeConverterService_1.TimeConverterService.convertToMicroseconds(timeString);
            }
            catch (error) {
                throw new Error("Invalid time format \"".concat(timeString, "\": ").concat(error instanceof Error ? error.message : 'Unknown error'));
            }
        }
        // Determine strategy type based on what was found
        if (timeMatch && hasPriority) {
            // Combined strategy: both time limit and priority
            return {
                type: 'priority_time_slice',
                parameters: {
                    time_slice_us: microseconds,
                    vruntime_boost: 0, // Default boost for priority
                },
                timeString: timeString,
                hasPriority: true,
            };
        }
        else if (timeMatch) {
            // Time slice only
            return {
                type: 'time_slice',
                parameters: {
                    time_slice_us: microseconds,
                    vruntime_boost: 0, // No priority boost for time-only strategy
                },
                timeString: timeString,
                hasPriority: false,
            };
        }
        else if (hasPriority) {
            // Priority only
            return {
                type: 'priority',
                parameters: {
                    time_slice_us: 0, // No time limit for priority-only strategy
                    vruntime_boost: 0, // Default boost value
                },
                hasPriority: true,
            };
        }
        else {
            // Default to priority if no specific strategy is detected
            return {
                type: 'priority',
                parameters: {
                    time_slice_us: 0,
                    vruntime_boost: 0,
                },
                hasPriority: false,
            };
        }
    };
    /**
     * Validate that an instruction can be parsed successfully
     *
     * @param instruction - Natural language instruction to validate
     * @returns True if instruction can be parsed, throws error otherwise
     */
    StrategyBuilderService.validateInstruction = function (instruction) {
        try {
            this.buildStrategy(instruction);
            return true;
        }
        catch (error) {
            throw new Error("Invalid instruction: ".concat(error instanceof Error ? error.message : 'Unknown error'));
        }
    };
    /**
     * Extract strategy summary information for logging/debugging
     *
     * @param instruction - Natural language instruction
     * @returns Summary of what would be built
     */
    StrategyBuilderService.analyzeInstruction = function (instruction) {
        try {
            var labelMap = LabelParserService_1.LabelParserService.extractLabelMap(instruction);
            var labels = Object.entries(labelMap);
            var strategyInfo = this.parseStrategyFromInstruction(instruction);
            return {
                hasLabels: labels.length > 0,
                labelCount: labels.length,
                hasTimeLimit: strategyInfo.timeString !== undefined,
                hasPriority: strategyInfo.hasPriority,
                strategyType: strategyInfo.type,
                timeString: strategyInfo.timeString,
            };
        }
        catch (error) {
            throw new Error("Cannot analyze instruction: ".concat(error instanceof Error ? error.message : 'Unknown error'));
        }
    };
    return StrategyBuilderService;
}());
exports.StrategyBuilderService = StrategyBuilderService;
