const ErrorCode = {
  InvalidParams: -32602,
  InternalError: -32603,
  MethodNotFound: -32601,
};
class McpError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
    this.data = undefined;
  }
}
const CallToolRequestSchema = {};
const ListToolsRequestSchema = {};
module.exports = { ErrorCode, McpError, CallToolRequestSchema, ListToolsRequestSchema };
