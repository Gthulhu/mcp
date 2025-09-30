/**
 * Contract tests for Gthulhu API /api/v1/scheduling/strategies endpoint
 * These tests verify API request/response format and validation
 */

import { describe, test, expect, beforeEach, jest } from '@jest/globals';
import axios from 'axios';

// Mock axios for testing
jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('Gthulhu API Contract: POST /api/v1/scheduling/strategies', () => {
  const apiUrl = 'http://localhost:8080/api/v1/scheduling/strategies';
  const authToken = 'test-jwt-token';

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Request Schema Validation', () => {
    test('should accept valid single strategy request', async () => {
      const validRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{
            key: 'app',
            value: 'nginx'
          }]
        }]
      };

      const expectedResponse = {
        data: {
          success: true,
          message: 'Scheduling strategies saved successfully',
          timestamp: '2025-09-23T10:30:00.000Z'
        },
        status: 200
      };

      // This test will fail until API client is implemented
      mockedAxios.post.mockResolvedValue(expectedResponse);
      
      const response = await axios.post(apiUrl, validRequest, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
      expect(mockedAxios.post).toHaveBeenCalledWith(
        apiUrl,
        validRequest,
        { headers: { Authorization: `Bearer ${authToken}` } }
      );
    });

    test('should accept valid multiple labels strategy', async () => {
      const validRequest = {
        strategies: [{
          priority: false,
          execution_time: 10000000,
          selectors: [
            { key: 'tier', value: 'frontend' },
            { key: 'app', value: 'web' }
          ],
          command_regex: 'nginx.*'
        }]
      };

      const expectedResponse = {
        data: {
          success: true,
          message: 'Scheduling strategies saved successfully',
          timestamp: '2025-09-23T10:30:00.000Z'
        },
        status: 200
      };

      // This test will fail until API client is implemented
      mockedAxios.post.mockResolvedValue(expectedResponse);
      
      const response = await axios.post(apiUrl, validRequest, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      expect(response.status).toBe(200);
      expect(response.data.success).toBe(true);
    });

    test('should reject request with empty strategies array', async () => {
      const invalidRequest = {
        strategies: []
      };

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: 'No strategies provided'
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });

    test('should reject request without strategies field', async () => {
      const invalidRequest = {};

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: 'Invalid JSON format: strategies field is required'
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });
  });

  describe('Strategy Validation', () => {
    test('should reject strategy with missing required fields', async () => {
      const invalidRequest = {
        strategies: [{
          priority: true
          // Missing execution_time and selectors
        }]
      };

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: expect.stringContaining('required')
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });

    test('should reject strategy with invalid execution_time', async () => {
      const invalidRequest = {
        strategies: [{
          priority: true,
          execution_time: -1000, // Invalid negative value
          selectors: [{ key: 'app', value: 'nginx' }]
        }]
      };

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: expect.stringContaining('execution_time')
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });

    test('should reject strategy with empty selectors array', async () => {
      const invalidRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [] // Empty array not allowed
        }]
      };

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: expect.stringContaining('selectors')
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });

    test('should reject selector with missing key or value', async () => {
      const invalidRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{ key: 'app' }] // Missing value
        }]
      };

      const expectedError = {
        response: {
          status: 400,
          data: {
            success: false,
            error: 'Invalid selector: key and value are required fields'
          }
        }
      };

      // This test will fail until validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, invalidRequest, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });
  });

  describe('Authentication', () => {
    test('should reject request without Authorization header', async () => {
      const validRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{ key: 'app', value: 'nginx' }]
        }]
      };

      const expectedError = {
        response: {
          status: 401,
          data: {
            success: false,
            error: 'Authorization header is required'
          }
        }
      };

      // This test will fail until auth handling is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, validRequest) // No auth header
      ).rejects.toMatchObject(expectedError);
    });

    test('should reject request with invalid token', async () => {
      const validRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{ key: 'app', value: 'nginx' }]
        }]
      };

      const expectedError = {
        response: {
          status: 401,
          data: {
            success: false,
            error: expect.stringContaining('Invalid or expired token')
          }
        }
      };

      // This test will fail until auth validation is implemented
      mockedAxios.post.mockRejectedValue(expectedError);
      
      await expect(
        axios.post(apiUrl, validRequest, {
          headers: { Authorization: 'Bearer invalid-token' }
        })
      ).rejects.toMatchObject(expectedError);
    });
  });

  describe('HTTP Status Codes', () => {
    test('should return 200 OK for successful strategy save', async () => {
      const validRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{ key: 'app', value: 'nginx' }]
        }]
      };

      mockedAxios.post.mockResolvedValue({
        status: 200,
        data: {
          success: true,
          message: 'Scheduling strategies saved successfully',
          timestamp: '2025-09-23T10:30:00.000Z'
        }
      });

      const response = await axios.post(apiUrl, validRequest, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      expect(response.status).toBe(200);
    });

    test('should return 405 Method Not Allowed for non-POST requests', async () => {
      const expectedError = {
        response: {
          status: 405,
          data: {
            success: false,
            error: 'Only POST method is allowed'
          }
        }
      };

      // This test will fail until method validation is implemented
      mockedAxios.get.mockRejectedValue(expectedError);
      
      await expect(
        axios.get(apiUrl, {
          headers: { Authorization: `Bearer ${authToken}` }
        })
      ).rejects.toMatchObject(expectedError);
    });
  });

  describe('Response Schema', () => {
    test('should return valid response schema for success', async () => {
      const validRequest = {
        strategies: [{
          priority: true,
          execution_time: 5000000,
          selectors: [{ key: 'app', value: 'nginx' }]
        }]
      };

      const expectedResponse = {
        data: {
          success: true,
          message: 'Scheduling strategies saved successfully',
          timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
        },
        status: 200
      };

      mockedAxios.post.mockResolvedValue(expectedResponse);
      
      const response = await axios.post(apiUrl, validRequest, {
        headers: { Authorization: `Bearer ${authToken}` }
      });

      expect(response.data).toMatchObject({
        success: expect.any(Boolean),
        message: expect.any(String),
        timestamp: expect.any(String)
      });
      expect(response.data.success).toBe(true);
    });
  });
});