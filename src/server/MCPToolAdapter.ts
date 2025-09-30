import { StrategyBuilderService } from '../services/StrategyBuilderService';
import { LabelParserService } from '../services/LabelParserService';
import { TimeConverterService } from '../services/TimeConverterService';
import { GthulhuApiClient } from '../services/GthulhuApiClient';

type ToolCallRequest = {
  method: 'tools/call';
  params: {
    name: string;
    arguments: { input?: string };
  };
};

type McpText = { type: 'text'; text: string };
type McpSuccess = { content: McpText[]; isError: false };
type McpError = { content: McpText[]; isError: true };

export class MCPToolAdapter {
  private api: GthulhuApiClient;

  constructor(
    config?: { apiUrl?: string; authToken?: string; timeout?: number },
    apiClient?: GthulhuApiClient
  ) {
    this.api = apiClient ||
      new GthulhuApiClient({
        baseUrl: config?.apiUrl || 'http://localhost:8080',
        apiToken: config?.authToken || 'test-token',
        timeout: config?.timeout ?? 5000,
        maxRetries: 0,
        retryDelay: 0,
        enableLogging: false,
      });
  }

  getToolDefinition(name: string) {
    if (name !== 'update_scheduling_strategy') {
      throw new Error(`Unknown tool: ${name}`);
    }
    return {
      name: 'update_scheduling_strategy',
      description: 'Update Gthulhu scheduler strategy for Kubernetes pods based on label selectors',
      inputSchema: {
        type: 'object',
        properties: {
          input: {
            type: 'string',
            description:
              "Natural language description of the scheduling requirement (e.g., 'Set priority for pods with app=nginx')",
          },
        },
        required: ['input'],
      },
    };
  }

  async updateSchedulingStrategy(request: ToolCallRequest): Promise<McpSuccess | McpError> {
    // Basic shape validation
    if (!request?.params?.arguments || typeof request.params.arguments !== 'object') {
      throw new Error('Invalid request: missing arguments');
    }
    const input = request.params.arguments.input;
    if (typeof input !== 'string') {
      throw new Error('Invalid request: input must be a string');
    }
    if (input.trim().length === 0) {
      throw new Error('Invalid request: input cannot be empty');
    }

    // Parse/Build
    try {
      const build = StrategyBuilderService.buildStrategy(input);
      const strategy = build.strategy;

      // Call API
      try {
        await this.api.createStrategies([strategy]);
      } catch (err) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: '❌ Failed to connect to Gthulhu API Server',
            },
          ],
        };
      }

      // Format success text. Time is displayed in ns per contract tests.
      const labelsText = build.labelsText;
      const parts: string[] = [];
      if (build.strategyType === 'priority') {
        parts.push('Priority: true');
      }
      if (build.strategyType === 'time_slice' || build.strategyType === 'priority_time_slice') {
        const us = build.strategy.time_slice_us;
        const ns = us * 1000;
        parts.push(`Time slice: ${ns.toLocaleString()} ns`);
      }

      const text = `✅ Successfully updated scheduling strategy\n\n` +
        `**Pod Labels:** ${labelsText}\n` +
        `**Strategy:** ${parts.join(', ')}\n` +
        `**Strategy Name:** ${strategy.name}`;

      return { isError: false, content: [{ type: 'text', text }] };
    } catch (e: any) {
      // Semantic/parse errors reported as error response (not thrown)
      return {
        isError: true,
        content: [
          {
            type: 'text',
            text: '❌ Could not parse pod labels from input',
          },
        ],
      };
    }
  }

  parseLabels(input: string) {
    return LabelParserService.parseLabels(input);
  }
}
