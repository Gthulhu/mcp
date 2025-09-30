# MCP Tool Contract: update_scheduling_strategy

## Tool Definition

```json
{
  "name": "update_scheduling_strategy",
  "description": "Update Gthulhu scheduler strategy for Kubernetes pods based on label selectors",
  "inputSchema": {
    "type": "object",
    "properties": {
      "input": {
        "type": "string",
        "description": "Natural language description of the scheduling requirement (e.g., 'Set priority for pods with app=nginx')"
      }
    },
    "required": ["input"]
  }
}
```

## Request Examples

### Example 1: Set Priority
```json
{
  "method": "tools/call",
  "params": {
    "name": "update_scheduling_strategy",
    "arguments": {
      "input": "Set priority for pods with app=nginx"
    }
  }
}
```

### Example 2: Set Execution Time
```json
{
  "method": "tools/call", 
  "params": {
    "name": "update_scheduling_strategy",
    "arguments": {
      "input": "Set execution time 5ms for pods with tier=frontend,app=web"
    }
  }
}
```

### Example 3: Complex Strategy
```json
{
  "method": "tools/call",
  "params": {
    "name": "update_scheduling_strategy", 
    "arguments": {
      "input": "High priority and 10ms time slice for database pods with app=postgres,role=primary"
    }
  }
}
```

## Response Schema

```json
{
  "type": "object",
  "properties": {
    "content": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "type": {
            "type": "string",
            "enum": ["text"]
          },
          "text": {
            "type": "string"
          }
        }
      }
    },
    "isError": {
      "type": "boolean"
    }
  }
}
```

## Success Response Examples

### Successful Strategy Update
```json
{
  "content": [
    {
      "type": "text", 
      "text": "✅ Successfully updated scheduling strategy for pods with labels app=nginx. Priority: true, Execution time: default. Strategy submitted to Gthulhu API Server."
    }
  ],
  "isError": false
}
```

### Multiple Labels Strategy
```json
{
  "content": [
    {
      "type": "text",
      "text": "✅ Successfully updated scheduling strategy for pods with labels tier=frontend,app=web. Priority: false, Execution time: 5,000,000 ns. Strategy submitted to Gthulhu API Server."
    }
  ],
  "isError": false  
}
```

## Error Response Examples

### Invalid Input Format
```json
{
  "content": [
    {
      "type": "text",
      "text": "❌ Could not parse pod labels from input. Please use format like 'Set priority for pods with app=nginx' or 'Set execution time 5ms for pods with tier=frontend'."
    }
  ],
  "isError": true
}
```

### Gthulhu API Connection Error
```json
{
  "content": [
    {
      "type": "text", 
      "text": "❌ Failed to connect to Gthulhu API Server at http://localhost:8080. Please ensure the API server is running and accessible."
    }
  ],
  "isError": true
}
```

### Invalid Time Format
```json
{
  "content": [
    {
      "type": "text",
      "text": "❌ Invalid time format '5xyz'. Supported formats: 5ms, 10us, 1s, or raw nanoseconds."
    }
  ],
  "isError": true
}
```

## Validation Rules

### Input Validation
- `input` field must be non-empty string
- Must contain recognizable label patterns (key=value)
- Time specifications must use valid units (ms, us, s) or be raw numbers

### Label Pattern Requirements  
- Labels must follow format: `key=value`
- Multiple labels separated by commas: `key1=value1,key2=value2`
- Whitespace around `=` and `,` is optional
- Keys must be valid Kubernetes label format

### Response Requirements
- Always include success/error indication in message
- Include parsed strategy details in success messages
- Provide specific error guidance in failure messages