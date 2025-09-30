/**
 * Natural Language Label Parser Service
 * 
 * This service extracts Kubernetes pod labels from natural language instructions.
 * It supports various formats and patterns commonly used in scheduling commands.
 */

import { LabelSelector, LabelSelectorMap } from '../models/SchedulingStrategy';

export interface ParsedLabels {
  /** Array of parsed label selectors */
  labels: LabelSelector[];
  /** Map format of labels for convenience */
  labelMap: LabelSelectorMap;
  /** Original instruction text */
  originalInstruction: string;
  /** Confidence score (0-1) of the parsing */
  confidence: number;
}

export class LabelParsingError extends Error {
  constructor(message: string, public readonly originalInstruction: string) {
    super(message);
    this.name = 'LabelParsingError';
  }
}

/**
 * Natural Language Label Parser Service
 * 
 * Extracts pod labels from various natural language formats:
 * - "Set priority for pods with app=nginx"
 * - "High priority for pods with app=web,tier=frontend"
 * - "Set execution time 5ms for pods with app = postgres , role = primary"
 */
export class LabelParserService {
  private static readonly LABEL_PATTERNS = [
    // Pattern 1: "with key=value" format
    /with\s+([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g,
    
    // Pattern 2: "with key = value" format (spaced)
    /with\s+([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g,
    
    // Pattern 3: Multiple labels "key1=value1,key2=value2"
    /([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)/g
  ];

  private static readonly COMMON_VARIATIONS = [
    // Replace common natural language variations
    { pattern: /\bpods?\s+with\s+labels?\s+/gi, replacement: 'pods with ' },
    { pattern: /\bcontainers?\s+with\s+/gi, replacement: 'pods with ' },
    { pattern: /\bworkloads?\s+with\s+/gi, replacement: 'pods with ' },
    { pattern: /\bapplications?\s+with\s+/gi, replacement: 'pods with ' },
    { pattern: /\bservices?\s+with\s+/gi, replacement: 'pods with ' },
  ];

  private static readonly LABEL_SEPARATORS = [
    /\s*,\s*/g,     // Comma separated
    /\s+and\s+/gi,  // "and" separated
    /\s*;\s*/g,     // Semicolon separated
    /\s*\|\s*/g     // Pipe separated
  ];

  /**
   * Parse labels from natural language instruction
   * @param instruction - Natural language instruction containing pod labels
   * @returns Parsed labels with metadata
   * @throws LabelParsingError if no valid labels found
   */
  public static parseLabels(instruction: string): ParsedLabels {
    if (!instruction || instruction.trim().length === 0) {
      throw new LabelParsingError('Instruction cannot be empty', instruction);
    }

    // Check for obvious malformed patterns early
    if (this.hasObviousMalformedPatterns(instruction)) {
      throw new LabelParsingError('Invalid label format detected', instruction);
    }

    // Normalize the instruction
    const normalizedInstruction = this.normalizeInstruction(instruction);
    
    // Extract labels using multiple patterns
    const extractedLabels = this.extractLabelsFromText(normalizedInstruction);
    
    if (extractedLabels.length === 0) {
      throw new LabelParsingError('No labels found in instruction', instruction);
    }

    // Validate extracted labels
    const validatedLabels = this.validateExtractedLabels(extractedLabels, instruction);
    
    // Convert to map format
    const labelMap = this.convertToLabelMap(validatedLabels);
    
    // Calculate confidence score
    const confidence = this.calculateConfidence(instruction, validatedLabels);

    return {
      labels: validatedLabels,
      labelMap,
      originalInstruction: instruction,
      confidence
    };
  }

  /**
   * Check for obviously malformed patterns that should fail immediately
   * @param instruction - Instruction to check
   * @returns True if obviously malformed
   */
  private static hasObviousMalformedPatterns(instruction: string): boolean {
    // Check for patterns that are clearly wrong
    const malformedPatterns = [
      /with\s+=\w+/i,         // "with =value"
      /with\s+\w+$/i,         // "with key" (no equals)
      /with\s+\w+\s+\w+$/i,   // "with key value" (space instead of =)
      /=\s*=/,                // Double equals "=="
      /with\s+\w+=$\s/i       // "with key=" (no value)
    ];
    
    return malformedPatterns.some(pattern => pattern.test(instruction));
  }

  /**
   * Normalize instruction text for better parsing
   * @param instruction - Raw instruction text
   * @returns Normalized instruction
   */
  private static normalizeInstruction(instruction: string): string {
    let normalized = instruction.trim();
    
    // Apply common variations
    this.COMMON_VARIATIONS.forEach(({ pattern, replacement }) => {
      normalized = normalized.replace(pattern, replacement);
    });
    
    return normalized;
  }

  /**
   * Extract labels from normalized text using multiple patterns
   * @param text - Normalized instruction text
   * @returns Array of raw label matches
   */
  private static extractLabelsFromText(text: string): Array<{ key: string; value: string; index: number }> {
    const allMatches: Array<{ key: string; value: string; index: number }> = [];
    
    // Try each pattern
    this.LABEL_PATTERNS.forEach(pattern => {
      let match;
      const regex = new RegExp(pattern.source, pattern.flags);
      
      while ((match = regex.exec(text)) !== null) {
        const key = match[1].trim();
        const value = match[2].trim();
        
        // Basic validation to reject obviously malformed patterns
        if (key.length > 0 && value.length > 0) {
          allMatches.push({
            key,
            value,
            index: match.index
          });
        }
      }
    });
    
    // Handle multiple labels in a single match (comma-separated)
    const expandedMatches = this.expandMultipleLabels(text, allMatches);
    
    // Remove duplicates and sort by position
    return this.deduplicateLabels(expandedMatches);
  }

  /**
   * Expand comma-separated labels within matches
   * @param text - Original text
   * @param matches - Initial matches
   * @returns Expanded matches
   */
  private static expandMultipleLabels(
    text: string, 
    matches: Array<{ key: string; value: string; index: number }>
  ): Array<{ key: string; value: string; index: number }> {
    const expandedMatches: Array<{ key: string; value: string; index: number }> = [];
    
    // Look for "with" followed by label pairs
    const withPattern = /with\s+([^.!?]+?)(?=\s+(?:set|for|and)|$)/gi;
    let withMatch: RegExpExecArray | null;
    
    while ((withMatch = withPattern.exec(text)) !== null) {
      const labelText = withMatch[1];
      const labelPairs = this.extractLabelPairs(labelText);
      
      labelPairs.forEach((pair, offset) => {
        expandedMatches.push({
          key: pair.key,
          value: pair.value,
          index: withMatch!.index + offset
        });
      });
    }
    
    // Add original matches if no "with" pattern matches found
    if (expandedMatches.length === 0) {
      expandedMatches.push(...matches);
    }
    
    return expandedMatches;
  }

  /**
   * Extract label pairs from text segment
   * @param labelText - Text containing label pairs
   * @returns Array of label pairs
   */
  private static extractLabelPairs(labelText: string): Array<{ key: string; value: string }> {
    const pairs: Array<{ key: string; value: string }> = [];
    
    // Split by separators
    let segments = [labelText];
    
    this.LABEL_SEPARATORS.forEach(separator => {
      const newSegments: string[] = [];
      segments.forEach(segment => {
        newSegments.push(...segment.split(separator));
      });
      segments = newSegments;
    });
    
    // Parse each segment
    segments.forEach(segment => {
      const trimmed = segment.trim();
      
      // More strict validation: must have exactly one = and non-empty key/value
      const match = trimmed.match(/^([a-zA-Z0-9._/-]+)\s*=\s*([a-zA-Z0-9._-]+)$/);
      
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim();
        
        // Additional validation for malformed cases
        if (key.length > 0 && value.length > 0 && 
            !key.includes('=') && !value.includes('=') &&
            !key.startsWith('=') && !value.startsWith('=')) {
          pairs.push({ key, value });
        }
      }
    });
    
    return pairs;
  }

  /**
   * Remove duplicate labels, keeping the first occurrence
   * @param matches - Array of label matches
   * @returns Deduplicated matches
   */
  private static deduplicateLabels(
    matches: Array<{ key: string; value: string; index: number }>
  ): Array<{ key: string; value: string; index: number }> {
    const seen = new Set<string>();
    const deduplicated: Array<{ key: string; value: string; index: number }> = [];
    
    // Sort by index to maintain order
    matches.sort((a, b) => a.index - b.index);
    
    matches.forEach(match => {
      const labelKey = `${match.key}=${match.value}`;
      if (!seen.has(labelKey)) {
        seen.add(labelKey);
        deduplicated.push(match);
      }
    });
    
    return deduplicated;
  }

  /**
   * Validate extracted labels against Kubernetes naming conventions
   * @param matches - Raw extracted matches
   * @param originalInstruction - Original instruction for error context
   * @returns Validated label selectors
   * @throws LabelParsingError if validation fails
   */
  private static validateExtractedLabels(
    matches: Array<{ key: string; value: string; index: number }>,
    originalInstruction: string
  ): LabelSelector[] {
    const validatedLabels: LabelSelector[] = [];
    
    matches.forEach(match => {
      try {
        // Validate key format
        if (!this.isValidLabelKey(match.key)) {
          throw new Error(`Invalid label key format: ${match.key}`);
        }
        
        // Validate value format
        if (!this.isValidLabelValue(match.value)) {
          throw new Error(`Invalid label value format: ${match.value}`);
        }
        
        validatedLabels.push({
          key: match.key,
          value: match.value
        });
        
      } catch (error) {
        throw new LabelParsingError(
          `Invalid label format: ${match.key}=${match.value}. ${error}`,
          originalInstruction
        );
      }
    });
    
    return validatedLabels;
  }

  /**
   * Validate label key according to Kubernetes conventions
   * @param key - Label key to validate
   * @returns True if valid
   */
  private static isValidLabelKey(key: string): boolean {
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
  }

  /**
   * Validate label value according to Kubernetes conventions
   * @param value - Label value to validate
   * @returns True if valid
   */
  private static isValidLabelValue(value: string): boolean {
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
  }

  /**
   * Convert label selectors to map format
   * @param labels - Array of label selectors
   * @returns Label selector map
   */
  private static convertToLabelMap(labels: LabelSelector[]): LabelSelectorMap {
    const labelMap: LabelSelectorMap = {};
    
    labels.forEach(label => {
      labelMap[label.key] = label.value;
    });
    
    return labelMap;
  }

  /**
   * Calculate confidence score for the parsing
   * @param instruction - Original instruction
   * @param labels - Parsed labels
   * @returns Confidence score (0-1)
   */
  private static calculateConfidence(instruction: string, labels: LabelSelector[]): number {
    let confidence = 0.5; // Base confidence
    
    // Increase confidence based on clear patterns
    if (/\bwith\s+[a-zA-Z0-9._/-]+\s*=\s*[a-zA-Z0-9._-]+/i.test(instruction)) {
      confidence += 0.3;
    }
    
    // Increase confidence for multiple labels
    if (labels.length > 1) {
      confidence += 0.1;
    }
    
    // Increase confidence for well-formed labels
    const wellFormedLabels = labels.filter(label => 
      /^[a-zA-Z][a-zA-Z0-9._-]*$/.test(label.key) &&
      /^[a-zA-Z0-9._-]+$/.test(label.value)
    );
    
    confidence += (wellFormedLabels.length / labels.length) * 0.1;
    
    // Cap at 1.0
    return Math.min(confidence, 1.0);
  }

  /**
   * Helper method to check if instruction contains labels
   * @param instruction - Instruction to check
   * @returns True if instruction likely contains labels
   */
  public static hasLabels(instruction: string): boolean {
    try {
      this.parseLabels(instruction);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Extract just the label map for convenience
   * @param instruction - Natural language instruction
   * @returns Label selector map
   * @throws LabelParsingError if parsing fails
   */
  public static extractLabelMap(instruction: string): LabelSelectorMap {
    const parsed = this.parseLabels(instruction);
    return parsed.labelMap;
  }

  /**
   * Get available patterns for debugging/testing
   * @returns Array of regex patterns used for parsing
   */
  public static getPatterns(): RegExp[] {
    return [...this.LABEL_PATTERNS];
  }
}