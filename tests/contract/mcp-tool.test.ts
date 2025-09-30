/**
 * Contract tests for MCP update_scheduling_strategy tool
 * These tests verify the MCP tool interface and expected responses
 */

import { describe, test, expect, beforeEach } from '@jest/globals';
import { MCPToolAdapter } from '../../src/server/MCPToolAdapter';

describe('MCP Tool Contract: update_scheduling_strategy', () => {
  let mcpAdapter: MCPToolAdapter;

  beforeEach(() => {
    mcpAdapter = new MCPToolAdapter({ apiUrl: 'http://localhost:65535', authToken: 'test' });
  });

  describe('Tool Definition', () => {
    test('should have correct tool name and description', () => {
      const expectedTool = {
        name: 'update_scheduling_strategy',
        description: 'Update Gthulhu scheduler strategy for Kubernetes pods based on label selectors',
        inputSchema: {
          type: 'object',
          properties: {
            input: {
              type: 'string',
              description: 'Natural language description of the scheduling requirement (e.g., \'Set priority for pods with app=nginx\')'
            }
          },
          required: ['input']
        }
      };

      const tool = mcpAdapter.getToolDefinition('update_scheduling_strategy');
      expect(tool).toMatchObject(expectedTool);
    });
  });

  describe('Request Validation', () => {
    test('should reject empty input', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {
            input: ''
          }
        }
      };

      await expect(mcpAdapter.updateSchedulingStrategy(request as any)).rejects.toThrow();
    });

    test('should reject missing input field', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {}
        }
      };

      await expect(mcpAdapter.updateSchedulingStrategy(request as any)).rejects.toThrow();
    });
  });

  describe('Success Response Format', () => {
    test('should return correct format for priority setting', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {
            input: 'Set priority for pods with app=nginx'
          }
        }
      };

      const expectedResponse = {
        content: [{
          type: 'text',
          text: expect.stringContaining('✅ Successfully updated scheduling strategy')
        }],
        isError: false
      };

      const response = await mcpAdapter.updateSchedulingStrategy(request as any);
      
      expect(response).toMatchObject(expectedResponse);
      expect(response.content[0].text).toContain('app=nginx');
      expect(response.content[0].text).toContain('Priority: true');
    });

    test('should return correct format for execution time setting', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {
            input: 'Set execution time 5ms for pods with tier=frontend,app=web'
          }
        }
      };

      const expectedResponse = {
        content: [{
          type: 'text',
          text: expect.stringContaining('✅ Successfully updated scheduling strategy')
        }],
        isError: false
      };

      const response = await mcpAdapter.updateSchedulingStrategy(request as any);
      
      expect(response).toMatchObject(expectedResponse);
      expect(response.content[0].text).toContain('tier=frontend,app=web');
      expect(response.content[0].text).toContain('5,000,000 ns');
    });
  });

  describe('Error Response Format', () => {
    test('should return error for invalid input format', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {
            input: 'invalid input without labels'
          }
        }
      };

      const expectedResponse = {
        content: [{
          type: 'text',
          text: expect.stringContaining('❌ Could not parse pod labels from input')
        }],
        isError: true
      };

      const response = await mcpAdapter.updateSchedulingStrategy(request as any);
      
      expect(response).toMatchObject(expectedResponse);
      expect(response.isError).toBe(true);
    });

    test('should return error for Gthulhu API connection failure', async () => {
      const request = {
        method: 'tools/call',
        params: {
          name: 'update_scheduling_strategy',
          arguments: {
            input: 'Set priority for pods with app=nginx'
          }
        }
      };

      const expectedResponse = {
        content: [{
          type: 'text',
          text: expect.stringContaining('❌ Failed to connect to Gthulhu API Server')
        }],
        isError: true
      };

      // Use an unreachable port in constructor so API call fails
      const response = await mcpAdapter.updateSchedulingStrategy(request as any);
      
      expect(response).toMatchObject(expectedResponse);
      expect(response.isError).toBe(true);
    });
  });

  describe('Label Pattern Validation', () => {
    test('should accept valid single label format', () => {
      const validInputs = [
        'Set priority for pods with app=nginx',
        'Set priority for pods with tier=frontend',
        'Set priority for pods with role=worker'
      ];

      validInputs.forEach(input => {
        expect(() => mcpAdapter.parseLabels(input)).not.toThrow();
      });
    });

    test('should accept valid multiple label format', () => {
      const validInputs = [
        'Set priority for pods with app=nginx,tier=frontend',
        'Set priority for pods with app=web,tier=frontend,role=server',
        'Set priority for pods with app = nginx , tier = frontend'
      ];

      validInputs.forEach(input => {
        expect(() => mcpAdapter.parseLabels(input)).not.toThrow();
      });
    });

    test('should reject invalid label formats', () => {
      const invalidInputs = [
        'Set priority for pods',
        'Set priority for pods with app',
        'Set priority for pods with =nginx',
        'Set priority for pods with app='
      ];

      invalidInputs.forEach(input => {
        expect(() => mcpAdapter.parseLabels(input)).toThrow();
      });
    });
  });
});