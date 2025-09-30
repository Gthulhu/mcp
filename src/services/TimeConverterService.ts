/**
 * Time Conversion Service
 * 
 * This service converts human-readable time formats to microseconds
 * for use with the Gthulhu API's execution_time_ns field.
 */

export interface TimeConversionResult {
  /** Original time string */
  originalTime: string;
  /** Converted time in microseconds */
  microseconds: number;
  /** Detected time unit */
  unit: string;
  /** Numeric value extracted */
  value: number;
}

export class TimeConversionError extends Error {
  constructor(message: string, public readonly originalTime: string) {
    super(message);
    this.name = 'TimeConversionError';
  }
}

/**
 * Time Conversion Service
 * 
 * Supports conversion from various time formats to microseconds:
 * - Seconds: "1s", "5sec", "10seconds" 
 * - Milliseconds: "1ms", "100msec", "500milliseconds"
 * - Microseconds: "1us", "1μs", "1000usec", "500microseconds"
 * - Nanoseconds: "1000ns", "5000nsec", "1000000nanoseconds"
 */
export class TimeConverterService {
  // Time unit conversion factors to microseconds
  private static readonly CONVERSION_FACTORS = {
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
    seconds: 1_000_000,
    second: 1_000_000,
    sec: 1_000_000,
    secs: 1_000_000,
    s: 1_000_000,
  };

  // Combined regex pattern for all time units (including negative numbers for proper error handling)
  private static readonly TIME_REGEX = /^(-?[0-9]*\.?[0-9]+)\s*(nanoseconds?|microseconds?|milliseconds?|seconds?|nsecs?|usecs?|msecs?|secs?|ns|us|μs|ms|s|sec)$/i;

  /**
   * Convert human-readable time to microseconds
   * @param timeString - Time string to convert (e.g., "5ms", "1.5s")
   * @returns Converted time in microseconds
   * @throws TimeConversionError if conversion fails
   */
  public static convertToMicroseconds(timeString: string): number {
    const result = this.parseTimeString(timeString);
    const factor = this.getConversionFactor(result.unit);
    const microseconds = Math.round(result.value * factor);
    return microseconds;
  }

  /**
   * Parse a time string and extract the numeric value and unit
   * @param timeString - The time string to parse
   * @returns An object containing the numeric value and unit
   * @throws TimeConversionError if the format is invalid
   */
  private static parseTimeString(timeString: string): { value: number; unit: string } {
    const trimmed = timeString.trim();
    const match = trimmed.match(this.TIME_REGEX);
    
    if (!match) {
      throw new TimeConversionError('Invalid time format', timeString);
    }
    
    const value = parseFloat(match[1]);
    const unit = match[2].toLowerCase();
    
    if (isNaN(value)) {
      throw new TimeConversionError('Invalid numeric value', timeString);
    }
    
    if (value < 0) {
      throw new TimeConversionError('Time values must be positive', timeString);
    }
    
    return { value, unit };
  }

  /**
   * Get conversion factor for a time unit
   * @param unit - Time unit string
   * @returns Conversion factor to microseconds
   * @throws TimeConversionError if unit is not supported
   */
  private static getConversionFactor(unit: string): number {
    const normalizedUnit = unit.toLowerCase();
    const factor = this.CONVERSION_FACTORS[normalizedUnit as keyof typeof this.CONVERSION_FACTORS];
    
    if (factor === undefined) {
      throw new TimeConversionError(`Unsupported time unit: ${unit}`, unit);
    }
    
    return factor;
  }

  /**
   * Check if a string represents a valid time format
   * @param timeString - String to check
   * @returns True if valid time format
   */
  public static isValidTimeFormat(timeString: string): boolean {
    try {
      this.parseTimeString(timeString);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get all supported time units
   * @returns Array of supported time unit strings
   */
  public static getSupportedUnits(): string[] {
    return Object.keys(this.CONVERSION_FACTORS);
  }

  /**
   * Convert microseconds back to human-readable format
   * @param microseconds - Time in microseconds
   * @param preferredUnit - Preferred unit for display (default: auto-detect)
   * @returns Human-readable time string
   */
  public static formatMicroseconds(
    microseconds: number, 
    preferredUnit?: 'ns' | 'us' | 'ms' | 's'
  ): string {
    if (microseconds < 0) {
      throw new TimeConversionError('Microseconds must be positive', microseconds.toString());
    }

    if (!isFinite(microseconds)) {
      throw new TimeConversionError('Microseconds must be finite', microseconds.toString());
    }

    // Auto-detect best unit if not specified
    let unit = preferredUnit;
    if (!unit) {
      if (microseconds < 1) {
        unit = 'ns';
      } else if (microseconds < 1000) {
        unit = 'us';
      } else if (microseconds < 1_000_000) {
        unit = 'ms';
      } else {
        unit = 's';
      }
    }

    // Convert to the target unit
    let value: number;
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
        value = microseconds / 1_000_000;
        break;
      default:
        throw new TimeConversionError(`Invalid unit for formatting: ${unit}`, unit);
    }

    // Format the value (remove unnecessary decimals)
    const formattedValue = value % 1 === 0 ? value.toString() : value.toFixed(3).replace(/\.?0+$/, '');
    
    return `${formattedValue}${unit}`;
  }

  /**
   * Batch convert multiple time strings
   * @param timeStrings - Array of time strings to convert
   * @returns Array of conversion results
   */
  public static batchConvert(timeStrings: string[]): TimeConversionResult[] {
    return timeStrings.map(timeString => {
      try {
        const parsed = this.parseTimeString(timeString);
        const factor = this.getConversionFactor(parsed.unit);
        const microseconds = Math.round(parsed.value * factor);
        
        return {
          originalTime: timeString,
          microseconds,
          unit: parsed.unit,
          value: parsed.value
        };
      } catch (error) {
        // Re-throw with context about which string failed
        if (error instanceof TimeConversionError) {
          throw new TimeConversionError(
            `Batch conversion failed for "${timeString}": ${error.message}`,
            timeString
          );
        }
        throw error;
      }
    });
  }

  /**
   * Compare two time strings
   * @param time1 - First time string
   * @param time2 - Second time string
   * @returns -1 if time1 < time2, 0 if equal, 1 if time1 > time2
   */
  public static compareTimeStrings(time1: string, time2: string): number {
    const microseconds1 = this.convertToMicroseconds(time1);
    const microseconds2 = this.convertToMicroseconds(time2);
    
    if (microseconds1 < microseconds2) return -1;
    if (microseconds1 > microseconds2) return 1;
    return 0;
  }

  /**
   * Validate time string for common edge cases
   * @param timeString - Time string to validate
   * @returns Validation result with details
   */
  public static validateTimeString(timeString: string): {
    isValid: boolean;
    error?: string;
    warnings?: string[];
  } {
    const warnings: string[] = [];
    
    try {
      const microseconds = this.convertToMicroseconds(timeString);
      
      // Add warnings for potential issues
      if (microseconds === 0) {
        warnings.push('Zero time value may not be meaningful for scheduling');
      }
      
      if (microseconds > 1_000_000_000) { // > 1000 seconds
        warnings.push('Very large time value may cause performance issues');
      }
      
      const parsed = this.parseTimeString(timeString);
      if (parsed.value < 1 && parsed.unit !== 'ns') {
        warnings.push('Fractional time values may be rounded');
      }
      
      return {
        isValid: true,
        warnings: warnings.length > 0 ? warnings : undefined
      };
      
    } catch (error) {
      return {
        isValid: false,
        error: error instanceof TimeConversionError ? error.message : 'Unknown validation error'
      };
    }
  }
}