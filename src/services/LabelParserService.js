"use strict";
/**
 * Natural Language Label Parser Service
 *
 * This service extracts Kubernetes pod labels from natural language instructions.
 * It supports various formats and patterns commonly used in scheduling commands.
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
var __spreadArray = (this && this.__spreadArray) || function (to, from, pack) {
    if (pack || arguments.length === 2) for (var i = 0, l = from.length, ar; i < l; i++) {
        if (ar || !(i in from)) {
            if (!ar) ar = Array.prototype.slice.call(from, 0, i);
            ar[i] = from[i];
        }
    }
    return to.concat(ar || Array.prototype.slice.call(from));
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.LabelParserService = exports.LabelParsingError = void 0;
var LabelParsingError = /** @class */ (function (_super) {
    __extends(LabelParsingError, _super);
    function LabelParsingError(message, originalInstruction) {
        var _this = _super.call(this, message) || this;
        _this.originalInstruction = originalInstruction;
        _this.name = 'LabelParsingError';
        return _this;
    }
    return LabelParsingError;
}(Error));
exports.LabelParsingError = LabelParsingError;
/**
 * Natural Language Label Parser Service
 *
 * Extracts pod labels from various natural language formats:
 * - "Set priority for pods with app=nginx"
 * - "High priority for pods with app=web,tier=frontend"
 * - "Set execution time 5ms for pods with app = postgres , role = primary"
 */
var LabelParserService = /** @class */ (function () {
    function LabelParserService() {
    }
    /**
     * Parse labels from natural language instruction
     * @param instruction - Natural language instruction containing pod labels
     * @returns Parsed labels with metadata
     * @throws LabelParsingError if no valid labels found
     */
    LabelParserService.parseLabels = function (instruction) {
        if (!instruction || instruction.trim().length === 0) {
            throw new LabelParsingError('Instruction cannot be empty', instruction);
        }
        // Check for obvious malformed patterns early
        if (this.hasObviousMalformedPatterns(instruction)) {
            throw new LabelParsingError('Invalid label format detected', instruction);
        }
        // Normalize the instruction
        var normalizedInstruction = this.normalizeInstruction(instruction);
        // Extract labels using multiple patterns
        var extractedLabels = this.extractLabelsFromText(normalizedInstruction);
        if (extractedLabels.length === 0) {
            throw new LabelParsingError('No labels found in instruction', instruction);
        }
        // Validate extracted labels
        var validatedLabels = this.validateExtractedLabels(extractedLabels, instruction);
        // Convert to map format
        var labelMap = this.convertToLabelMap(validatedLabels);
        // Calculate confidence score
        var confidence = this.calculateConfidence(instruction, validatedLabels);
        return {
            labels: validatedLabels,
            labelMap: labelMap,
            originalInstruction: instruction,
            confidence: confidence
        };
    };
    /**
     * Check for obviously malformed patterns that should fail immediately
     * @param instruction - Instruction to check
     * @returns True if obviously malformed
     */
    LabelParserService.hasObviousMalformedPatterns = function (instruction) {
        // Check for patterns that are clearly wrong
        var malformedPatterns = [
            /with\s+=\w+/i, // "with =value"
            /with\s+\w+$/i, // "with key" (no equals)
            /with\s+\w+\s+\w+$/i, // "with key value" (space instead of =)
            /=\s*=/, // Double equals "=="
            /with\s+\w+=$\s/i // "with key=" (no value)
        ];
        return malformedPatterns.some(function (pattern) { return pattern.test(instruction); });
    };
    /**
     * Normalize instruction text for better parsing
     * @param instruction - Raw instruction text
     * @returns Normalized instruction
     */
    LabelParserService.normalizeInstruction = function (instruction) {
        var normalized = instruction.trim();
        // Apply common variations
        this.COMMON_VARIATIONS.forEach(function (_a) {
            var pattern = _a.pattern, replacement = _a.replacement;
            normalized = normalized.replace(pattern, replacement);
        });
        return normalized;
    };
    /**
     * Extract labels from normalized text using multiple patterns
     * @param text - Normalized instruction text
     * @returns Array of raw label matches
     */
    LabelParserService.extractLabelsFromText = function (text) {
        var allMatches = [];
        // Try each pattern
        this.LABEL_PATTERNS.forEach(function (pattern) {
            var match;
            var regex = new RegExp(pattern.source, pattern.flags);
            while ((match = regex.exec(text)) !== null) {
                var key = match[1].trim();
                var value = match[2].trim();
                // Basic validation to reject obviously malformed patterns
                if (key.length > 0 && value.length > 0) {
                    allMatches.push({
                        key: key,
                        value: value,
                        index: match.index
                    });
                }
            }
        });
        // Handle multiple labels in a single match (comma-separated)
        var expandedMatches = this.expandMultipleLabels(text, allMatches);
        // Remove duplicates and sort by position
        return this.deduplicateLabels(expandedMatches);
    };
    /**
     * Expand comma-separated labels within matches
     * @param text - Original text
     * @param matches - Initial matches
     * @returns Expanded matches
     */
    LabelParserService.expandMultipleLabels = function (text, matches) {
        var expandedMatches = [];
        // Look for "with" followed by label pairs
        var withPattern = /with\s+([^.!?]+?)(?=\s+(?:set|for|and)|$)/gi;
        var withMatch;
        while ((withMatch = withPattern.exec(text)) !== null) {
            var labelText = withMatch[1];
            var labelPairs = this.extractLabelPairs(labelText);
            labelPairs.forEach(function (pair, offset) {
                expandedMatches.push({
                    key: pair.key,
                    value: pair.value,
                    index: withMatch.index + offset
                });
            });
        }
        // Add original matches if no "with" pattern matches found
        if (expandedMatches.length === 0) {
            expandedMatches.push.apply(expandedMatches, matches);
        }
        return expandedMatches;
    };
    /**
     * Extract label pairs from text segment
     * @param labelText - Text containing label pairs
     * @returns Array of label pairs
     */
    LabelParserService.extractLabelPairs = function (labelText) {
        var pairs = [];
        // Split by separators
        var segments = [labelText];
        this.LABEL_SEPARATORS.forEach(function (separator) {
            var newSegments = [];
            segments.forEach(function (segment) {
                newSegments.push.apply(newSegments, segment.split(separator));
            });
            segments = newSegments;
        });
        // Parse each segment
        segments.forEach(function (segment) {
            var trimmed = segment.trim();
            // More strict validation: must have exactly one = and non-empty key/value
            var match = trimmed.match(/^([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)$/);
            if (match) {
                var key = match[1].trim();
                var value = match[2].trim();
                // Additional validation for malformed cases
                if (key.length > 0 && value.length > 0 &&
                    !key.includes('=') && !value.includes('=') &&
                    !key.startsWith('=') && !value.startsWith('=')) {
                    pairs.push({ key: key, value: value });
                }
            }
        });
        return pairs;
    };
    /**
     * Remove duplicate labels, keeping the first occurrence
     * @param matches - Array of label matches
     * @returns Deduplicated matches
     */
    LabelParserService.deduplicateLabels = function (matches) {
        var seen = new Set();
        var deduplicated = [];
        // Sort by index to maintain order
        matches.sort(function (a, b) { return a.index - b.index; });
        matches.forEach(function (match) {
            var labelKey = "".concat(match.key, "=").concat(match.value);
            if (!seen.has(labelKey)) {
                seen.add(labelKey);
                deduplicated.push(match);
            }
        });
        return deduplicated;
    };
    /**
     * Validate extracted labels against Kubernetes naming conventions
     * @param matches - Raw extracted matches
     * @param originalInstruction - Original instruction for error context
     * @returns Validated label selectors
     * @throws LabelParsingError if validation fails
     */
    LabelParserService.validateExtractedLabels = function (matches, originalInstruction) {
        var _this = this;
        var validatedLabels = [];
        matches.forEach(function (match) {
            try {
                // Validate key format
                if (!_this.isValidLabelKey(match.key)) {
                    throw new Error("Invalid label key format: ".concat(match.key));
                }
                // Validate value format
                if (!_this.isValidLabelValue(match.value)) {
                    throw new Error("Invalid label value format: ".concat(match.value));
                }
                validatedLabels.push({
                    key: match.key,
                    value: match.value
                });
            }
            catch (error) {
                throw new LabelParsingError("Invalid label format: ".concat(match.key, "=").concat(match.value, ". ").concat(error), originalInstruction);
            }
        });
        return validatedLabels;
    };
    /**
     * Validate label key according to Kubernetes conventions
     * @param key - Label key to validate
     * @returns True if valid
     */
    LabelParserService.isValidLabelKey = function (key) {
        // Basic validation - more comprehensive validation is in Zod schema
        if (key.length === 0 || key.length > 253) {
            return false;
        }
        // Must start and end with alphanumeric
        if (!/^[a-zA-Z0-9]/.test(key) || !/[a-zA-Z0-9]$/.test(key)) {
            return false;
        }
        // Can contain alphanumeric, hyphens, underscores, dots, and slashes
        return /^[a-zA-Z0-9._/-]+$/.test(key);
    };
    /**
     * Validate label value according to Kubernetes conventions
     * @param value - Label value to validate
     * @returns True if valid
     */
    LabelParserService.isValidLabelValue = function (value) {
        // Basic validation - more comprehensive validation is in Zod schema
        if (value.length > 63) {
            return false;
        }
        // Empty values are allowed
        if (value.length === 0) {
            return true;
        }
        // Must start and end with alphanumeric
        if (!/^[a-zA-Z0-9]/.test(value) || !/[a-zA-Z0-9]$/.test(value)) {
            return false;
        }
        // Can contain alphanumeric, hyphens, underscores, and dots
        return /^[a-zA-Z0-9._-]+$/.test(value);
    };
    /**
     * Convert label selectors to map format
     * @param labels - Array of label selectors
     * @returns Label selector map
     */
    LabelParserService.convertToLabelMap = function (labels) {
        var labelMap = {};
        labels.forEach(function (label) {
            labelMap[label.key] = label.value;
        });
        return labelMap;
    };
    /**
     * Calculate confidence score for the parsing
     * @param instruction - Original instruction
     * @param labels - Parsed labels
     * @returns Confidence score (0-1)
     */
    LabelParserService.calculateConfidence = function (instruction, labels) {
        var confidence = 0.5; // Base confidence
        // Increase confidence based on clear patterns
        if (/\bwith\s+[a-zA-Z0-9._/-]+\s*=\s*[a-zA-Z0-9._-]+/i.test(instruction)) {
            confidence += 0.3;
        }
        // Increase confidence for multiple labels
        if (labels.length > 1) {
            confidence += 0.1;
        }
        // Increase confidence for well-formed labels
        var wellFormedLabels = labels.filter(function (label) {
            return /^[a-zA-Z][a-zA-Z0-9._-]*$/.test(label.key) &&
                /^[a-zA-Z0-9._-]+$/.test(label.value);
        });
        confidence += (wellFormedLabels.length / labels.length) * 0.1;
        // Cap at 1.0
        return Math.min(confidence, 1.0);
    };
    /**
     * Helper method to check if instruction contains labels
     * @param instruction - Instruction to check
     * @returns True if instruction likely contains labels
     */
    LabelParserService.hasLabels = function (instruction) {
        try {
            this.parseLabels(instruction);
            return true;
        }
        catch (error) {
            return false;
        }
    };
    /**
     * Extract just the label map for convenience
     * @param instruction - Natural language instruction
     * @returns Label selector map
     * @throws LabelParsingError if parsing fails
     */
    LabelParserService.extractLabelMap = function (instruction) {
        var parsed = this.parseLabels(instruction);
        return parsed.labelMap;
    };
    /**
     * Get available patterns for debugging/testing
     * @returns Array of regex patterns used for parsing
     */
    LabelParserService.getPatterns = function () {
        return __spreadArray([], this.LABEL_PATTERNS, true);
    };
    LabelParserService.LABEL_PATTERNS = [
        // Pattern 1: "with key=value" format
        /with\s+([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g,
        // Pattern 2: "with key = value" format (spaced)
        /with\s+([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g,
        // Pattern 3: Multiple labels "key1=value1,key2=value2"
        /([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g
    ];
    LabelParserService.COMMON_VARIATIONS = [
        // Replace common natural language variations
        { pattern: /\bpods?\s+with\s+labels?\s+/gi, replacement: 'pods with ' },
        { pattern: /\bcontainers?\s+with\s+/gi, replacement: 'pods with ' },
        { pattern: /\bworkloads?\s+with\s+/gi, replacement: 'pods with ' },
        { pattern: /\bapplications?\s+with\s+/gi, replacement: 'pods with ' },
        { pattern: /\bservices?\s+with\s+/gi, replacement: 'pods with ' },
    ];
    LabelParserService.LABEL_SEPARATORS = [
        /\s*,\s*/g, // Comma separated
        /\s+and\s+/gi, // "and" separated
        /\s*;\s*/g, // Semicolon separated
        /\s*\|\s*/g // Pipe separated
    ];
    return LabelParserService;
}());
exports.LabelParserService = LabelParserService;
