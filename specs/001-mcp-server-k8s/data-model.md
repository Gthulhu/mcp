# Data Model: MCP Server for Gthulhu Kubernetes Integration

## Core Entities

### SchedulingStrategy
**Purpose**: Represents a scheduling strategy to be applied to pods matching specific criteria

**Fields**:
- `priority: boolean` - Whether to set high priority (vtime=0) for matched processes
- `execution_time: number` - Time slice in nanoseconds for matched processes  
- `selectors: LabelSelector[]` - Array of label selectors to match pods
- `command_regex?: string` - Optional regex pattern to match process commands

**Validation Rules**:
- `execution_time` must be positive integer
- `selectors` array must not be empty
- If `command_regex` provided, must be valid regex pattern

**State Transitions**:
- Created → Validated → Submitted → Applied/Failed

### LabelSelector
**Purpose**: Kubernetes label key-value pair for pod selection

**Fields**:
- `key: string` - Kubernetes label key (e.g., "app", "tier")
- `value: string` - Kubernetes label value (e.g., "nginx", "frontend")

**Validation Rules**:
- `key` must be valid Kubernetes label key format
- `value` must be non-empty string
- Both fields required

### MCPToolRequest
**Purpose**: Incoming request from MCP client containing natural language input

**Fields**:
- `input: string` - Natural language description of scheduling requirement
- `context?: object` - Optional context from MCP client

**Validation Rules**:
- `input` must be non-empty string
- Must contain recognizable pod label patterns

### MCPToolResponse
**Purpose**: Response sent back to MCP client with operation results

**Fields**:
- `success: boolean` - Whether operation completed successfully
- `message: string` - Human-readable status message
- `strategy?: SchedulingStrategy` - Generated strategy (if successful)
- `error?: string` - Error details (if failed)

**Validation Rules**:
- `message` always required
- `strategy` required when `success: true`
- `error` required when `success: false`

### GthulhuApiRequest
**Purpose**: Request payload for Gthulhu API Server

**Fields**:
- `strategies: SchedulingStrategy[]` - Array of strategies to apply

**Validation Rules**:
- `strategies` array must not be empty
- Each strategy must be valid SchedulingStrategy

### Configuration
**Purpose**: Application configuration settings

**Fields**:
- `gthulhu_api_url: string` - Base URL for Gthulhu API Server
- `gthulhu_api_token?: string` - Optional JWT token for authentication
- `log_level: string` - Logging level (debug, info, warn, error)
- `timeout_ms: number` - HTTP request timeout in milliseconds
- `retry_attempts: number` - Number of retry attempts for failed requests

**Validation Rules**:
- `gthulhu_api_url` must be valid URL
- `log_level` must be one of: debug, info, warn, error
- `timeout_ms` must be positive integer
- `retry_attempts` must be non-negative integer

## Entity Relationships

```
MCPToolRequest
    ↓ (parses)
LabelSelector[] + priority + execution_time
    ↓ (creates)
SchedulingStrategy
    ↓ (wraps in)
GthulhuApiRequest
    ↓ (sends to Gthulhu API)
MCPToolResponse
```

## Input/Output Patterns

### Natural Language Patterns
- "Set priority for pods with app=nginx"
- "Set execution time 5ms for pods with tier=frontend,app=web"  
- "High priority for database pods with app=postgres"
- "Set 10ms time slice for app=redis pods"

### Label Extraction Patterns
- `key=value` format
- Multiple labels: `key1=value1,key2=value2`
- Whitespace tolerance: `app = nginx , tier = frontend`

### Time Unit Conversion
- `5ms` → 5,000,000 nanoseconds
- `10us` → 10,000 nanoseconds  
- `1s` → 1,000,000,000 nanoseconds
- Raw numbers assumed to be nanoseconds