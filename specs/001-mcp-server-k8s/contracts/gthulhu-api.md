# Gthulhu API Contract: Scheduling Strategies

## Endpoint: POST /api/v1/scheduling/strategies

### Request Schema

```json
{
  "type": "object",
  "properties": {
    "strategies": {
      "type": "array",
      "items": {
        "type": "object", 
        "properties": {
          "priority": {
            "type": "boolean",
            "description": "If true, set vtime to minimum vtime for high priority scheduling"
          },
          "execution_time": {
            "type": "integer",
            "minimum": 1,
            "description": "Time slice for this process in nanoseconds"
          },
          "selectors": {
            "type": "array",
            "items": {
              "type": "object",
              "properties": {
                "key": {
                  "type": "string",
                  "description": "Kubernetes label key"
                },
                "value": {
                  "type": "string", 
                  "description": "Kubernetes label value"
                }
              },
              "required": ["key", "value"]
            },
            "minItems": 1
          },
          "command_regex": {
            "type": "string",
            "description": "Optional regex pattern to match process command"
          }
        },
        "required": ["priority", "execution_time", "selectors"]
      },
      "minItems": 1
    }
  },
  "required": ["strategies"]
}
```

### Request Examples

#### Single Strategy Request
```json
{
  "strategies": [
    {
      "priority": true,
      "execution_time": 5000000,
      "selectors": [
        {
          "key": "app", 
          "value": "nginx"
        }
      ]
    }
  ]
}
```

#### Multiple Labels Strategy
```json
{
  "strategies": [
    {
      "priority": false,
      "execution_time": 10000000,
      "selectors": [
        {
          "key": "tier",
          "value": "frontend"
        },
        {
          "key": "app",
          "value": "web"
        }
      ],
      "command_regex": "nginx.*"
    }
  ]
}
```

### Response Schema

```json
{
  "type": "object",
  "properties": {
    "success": {
      "type": "boolean"
    },
    "message": {
      "type": "string" 
    },
    "timestamp": {
      "type": "string",
      "format": "date-time"
    }
  },
  "required": ["success", "message", "timestamp"]
}
```

### Success Response Example
```json
{
  "success": true,
  "message": "Scheduling strategies saved successfully", 
  "timestamp": "2025-09-23T10:30:00.000Z"
}
```

### Error Response Examples

#### Invalid Request Format
```json
{
  "success": false,
  "error": "Invalid JSON format: strategies field is required"
}
```

#### Empty Strategies Array
```json
{
  "success": false,
  "error": "No strategies provided"
}
```

#### Invalid Selector Format  
```json
{
  "success": false,
  "error": "Invalid selector: key and value are required fields"
}
```

## Authentication

### JWT Token Required
- Include `Authorization: Bearer <token>` header
- Token obtained from POST `/api/v1/auth/token` endpoint
- Token expires based on server configuration

### Authentication Error Response
```json
{
  "success": false,
  "error": "Authorization header is required"
}
```

## HTTP Status Codes

- `200 OK` - Strategy successfully saved
- `400 Bad Request` - Invalid request format or validation errors
- `401 Unauthorized` - Missing or invalid authentication token
- `405 Method Not Allowed` - Non-POST request method
- `500 Internal Server Error` - Server-side processing error

## Rate Limiting

- No explicit rate limiting documented
- Reasonable usage expected (development team scale)
- Server may implement internal limits

## Validation Rules

### Strategy Validation
- `priority` must be boolean value
- `execution_time` must be positive integer (nanoseconds)
- `selectors` array must contain at least one selector
- Each selector must have both `key` and `value` strings
- `command_regex` if provided must be valid regex pattern

### Label Key Validation
- Must follow Kubernetes label naming conventions
- Alphanumeric characters, hyphens, underscores, dots allowed
- Must start and end with alphanumeric character
- Maximum length typically 253 characters