# Quickstart Guide: MCP Server for Gthulhu Kubernetes Integration

## Prerequisites

- Node.js 18+ installed
- TypeScript development environment
- Access to running Gthulhu API Server
- Kubernetes cluster with labeled pods (for testing)

## Installation

```bash
# Clone and setup project
git clone <repository>
cd gthulhu-mcp
npm install

# Build TypeScript
npm run build

# Run tests
npm test
```

## Configuration

Create `config.json`:

```json
{
  "gthulhu_api_url": "http://localhost:8080",
  "gthulhu_api_token": "your-jwt-token-here",
  "log_level": "info",
  "timeout_ms": 5000,
  "retry_attempts": 3
}
```

## MCP Server Setup

### 1. Start MCP Server

```bash
# Start in development mode
npm run dev

# Or start built version
npm start
```

### 2. Connect from MCP Client

Configure your MCP client (Claude Desktop, etc.) to connect to the server:

```json
{
  "mcpServers": {
    "gthulhu-scheduler": {
      "command": "node", 
      "args": ["/path/to/gthulhu-mcp/dist/index.js"],
      "env": {
        "CONFIG_PATH": "/path/to/config.json"
      }
    }
  }
}
```

## Usage Examples

### Example 1: Set Priority for Nginx Pods

**User Input (in chat):**
```
Set priority for pods with app=nginx
```

**Expected Behavior:**
1. MCP Server parses "app=nginx" label selector
2. Creates SchedulingStrategy with priority=true
3. Submits to Gthulhu API Server
4. Returns success confirmation

**Verification:**
```bash
# Check Gthulhu API to verify strategy was applied
curl -H "Authorization: Bearer $TOKEN" \
  http://localhost:8080/api/v1/scheduling/strategies
```

### Example 2: Set Execution Time for Frontend Pods

**User Input:**
```
Set execution time 5ms for pods with tier=frontend,app=web
```

**Expected Behavior:**
1. Parses multiple label selectors: tier=frontend, app=web
2. Converts 5ms to 5,000,000 nanoseconds
3. Creates SchedulingStrategy with execution_time=5000000
4. Submits to Gthulhu API Server

### Example 3: Complex Strategy

**User Input:**
```
High priority and 10ms time slice for database pods with app=postgres,role=primary
```

**Expected Behavior:**
1. Parses priority=true and execution_time=10ms
2. Extracts labels: app=postgres, role=primary
3. Creates comprehensive SchedulingStrategy
4. Submits successfully

## Testing Scenarios

### Functional Tests

1. **Label Parsing Test**
   - Input: Various label formats
   - Verify: Correct LabelSelector extraction
   
2. **Time Conversion Test**
   - Input: Different time units (ms, us, s)
   - Verify: Correct nanosecond conversion

3. **API Integration Test**
   - Mock Gthulhu API responses
   - Verify: Correct payload generation and submission

4. **Error Handling Test**
   - Invalid inputs, API failures
   - Verify: Appropriate error messages

### Integration Tests

1. **End-to-End MCP Flow**
   - Real MCP client connection
   - Full request/response cycle
   - Verify: Complete workflow

2. **Gthulhu API Integration**
   - Real API server connection
   - Strategy submission and retrieval
   - Verify: Strategies properly applied

## Troubleshooting

### Common Issues

1. **"Could not parse pod labels"**
   - Check input format: use `key=value` syntax
   - Ensure proper label naming conventions

2. **"Failed to connect to Gthulhu API"**
   - Verify API server is running
   - Check URL and authentication token
   - Confirm network connectivity

3. **"MCP Server not responding"**
   - Check server logs for errors
   - Verify Node.js version compatibility
   - Ensure proper configuration file

### Debug Mode

Enable debug logging:

```json
{
  "log_level": "debug"
}
```

View detailed logs:
```bash
npm run dev 2>&1 | grep DEBUG
```

## Performance Verification

### Response Time Test
```bash
# Measure MCP tool call response time
time echo '{"method":"tools/call","params":{"name":"update_scheduling_strategy","arguments":{"input":"Set priority for pods with app=test"}}}' | nc localhost 3000
```

Target: <100ms response time

### Memory Usage Test
```bash
# Monitor memory usage during operation
ps aux | grep node
```

Target: <50MB memory usage

### Concurrent Request Test
```bash
# Test multiple simultaneous requests
for i in {1..10}; do
  (echo "Test request $i" | nc localhost 3000) &
done
wait
```

Target: Handle 10+ concurrent requests successfully

## Success Criteria

✅ MCP Server starts without errors  
✅ Successfully parses natural language input  
✅ Correctly extracts Kubernetes label selectors  
✅ Properly converts time units to nanoseconds  
✅ Successfully submits strategies to Gthulhu API  
✅ Provides clear success/error feedback  
✅ Meets performance targets (<100ms, <50MB)  
✅ Handles concurrent requests reliably