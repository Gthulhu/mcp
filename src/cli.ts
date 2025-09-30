#!/usr/bin/env node
/**
 * Gthulhu MCP CLI
 *
 * Standalone CLI to:
 * - run the update_scheduling_strategy tool from a shell
 * - inspect and save configuration
 * - check API health
 * - start the MCP server
 */
import { Command } from 'commander';
import { ConfigService } from './services/ConfigService';
import { StrategyBuilderService } from './services/StrategyBuilderService';
import { GthulhuApiClient } from './services/GthulhuApiClient';
import { createMCPServer } from './server/MCPServer';

const program = new Command();
const VERSION = '1.0.0';

function loadConfig(configPath?: string) {
  if (configPath) {
    return ConfigService.initialize(configPath);
  }
  return ConfigService.getInstance();
}

function formatMicroseconds(us: number): string {
  return us.toLocaleString();
}

program
  .name('gthulhu-mcp')
  .description('MCP CLI for Gthulhu scheduler integration')
  .version(VERSION)
  .option('-c, --config <path>', 'Path to configuration JSON file');

program
  .command('config:show')
  .description('Show current configuration (use --sanitize to redact secrets)')
  .option('--sanitize', 'Redact sensitive values', false)
  .action((opts, cmd) => {
    const cfgPath = cmd.parent?.getOptionValue('config') as string | undefined;
    const cfg = loadConfig(cfgPath);
    const usedPath = cfg.getFilePath();
    if (opts.sanitize) {
      const json = cfg.exportConfigToJson();
      // print sanitized JSON
      // eslint-disable-next-line no-console
      console.log(json);
    } else {
      // eslint-disable-next-line no-console
      console.log(JSON.stringify(cfg.getConfig(), null, 2));
    }
    // eslint-disable-next-line no-console
    console.error(`Using config file: ${usedPath || '(defaults only, no file found)'}`);
  });

program
  .command('config:save')
  .description('Save current (sanitized) configuration to a file')
  .argument('[out]', 'Output path (default: config/config.json)')
  .action((out: string | undefined, cmd) => {
    const cfgPath = cmd.parent?.getOptionValue('config') as string | undefined;
    const cfg = loadConfig(cfgPath);
    cfg.saveConfig(out);
    // eslint-disable-next-line no-console
    console.log(`Configuration saved to ${out || 'config/config.json'}`);
  });

program
  .command('api:health')
  .description('Perform health check against Gthulhu API')
  .option('--api-url <url>', 'API base URL override')
  .option('--token <token>', 'API token override')
  .option('--timeout <ms>', 'Request timeout in ms', (v) => parseInt(v, 10))
  .action(async (opts, cmd) => {
    const cfgPath = cmd.parent?.getOptionValue('config') as string | undefined;
    const cfg = loadConfig(cfgPath).getConfig();
    const apiClient = new GthulhuApiClient({
      baseUrl: opts.apiUrl || cfg.gthulhuApi.baseUrl,
      apiToken: opts.token || cfg.auth.apiToken || '',
      timeout: opts.timeout || cfg.gthulhuApi.timeout || 5000,
      maxRetries: cfg.gthulhuApi.maxRetries || 3,
      retryDelay: cfg.gthulhuApi.retryDelay || 1000,
      enableLogging: !!cfg.gthulhuApi.logging,
    });
    const result = await apiClient.healthCheck();
    // eslint-disable-next-line no-console
    console.log(JSON.stringify(result, null, 2));
  });

program
  .command('tool:update')
  .description('Run update_scheduling_strategy tool with a natural language instruction')
  .requiredOption('-i, --instruction <text>', 'Instruction text, e.g. "Set priority for pods with app=nginx"')
  .option('--api-url <url>', 'API base URL override')
  .option('--token <token>', 'API token override')
  .option('--timeout <ms>', 'Request timeout in ms', (v) => parseInt(v, 10))
  .action(async (opts, cmd) => {
    const cfgPath = cmd.parent?.getOptionValue('config') as string | undefined;
    const cfgSvc = loadConfig(cfgPath);
    const cfg = cfgSvc.getConfig();

    // Build strategy from natural language
    const build = StrategyBuilderService.buildStrategy(opts.instruction);
    const strategies = [build.strategy];

    const apiClient = new GthulhuApiClient({
      baseUrl: opts.apiUrl || cfg.gthulhuApi.baseUrl,
      apiToken: opts.token || cfg.auth.apiToken || '',
      timeout: opts.timeout || cfg.gthulhuApi.timeout || 5000,
      maxRetries: cfg.gthulhuApi.maxRetries || 3,
      retryDelay: cfg.gthulhuApi.retryDelay || 1000,
      enableLogging: !!cfg.gthulhuApi.logging,
    });

    try {
      const response = await apiClient.createStrategies(strategies);
      // Format similar to MCP success output
      const labelsText = build.labelsText;
      let strategyDescription = '';
      if (build.strategyType === 'priority') {
        strategyDescription = 'Priority: true';
      } else if (build.strategyType === 'time_slice') {
        strategyDescription = `Time slice: ${formatMicroseconds(build.strategy.time_slice_us)} us`;
      } else if (build.strategyType === 'priority_time_slice') {
        strategyDescription = `Priority: true, Time slice: ${formatMicroseconds(build.strategy.time_slice_us)} us`;
      }

      // eslint-disable-next-line no-console
      console.log(
        [
          '✅ Successfully updated scheduling strategy',
          `Pod Labels: ${labelsText}`,
          `Strategy: ${strategyDescription}`,
          `Strategy Name: ${build.strategy.name}`,
          `API Response: ${JSON.stringify(response)}`,
        ].join('\n')
      );
    } catch (err: any) {
      // eslint-disable-next-line no-console
      console.error('❌ Failed to update scheduling strategy:', err?.message || String(err));
      process.exitCode = 1;
    }
  });

program
  .command('server')
  .description('Start the MCP server (stdio transport)')
  .option('--api-url <url>', 'API base URL override')
  .option('--token <token>', 'API token override (if not using --public-key)')
  .option('--public-key <path>', 'Path to PEM public key for JWT token flow')
  .option('--timeout <ms>', 'Request timeout in ms', (v) => parseInt(v, 10))
  .option('--debug', 'Enable debug logging', false)
  .action(async (opts, cmd) => {
    const cfgPath = cmd.parent?.getOptionValue('config') as string | undefined;
    const cfg = loadConfig(cfgPath).getConfig();

    const server = createMCPServer({
      apiUrl: opts.apiUrl || cfg.gthulhuApi.baseUrl,
      authToken: opts.token || cfg.auth.apiToken,
      publicKeyPath: opts.publicKey || process.env.GTHULHU_MCP_PUBLIC_KEY || process.env.GTHULHU_PUBLIC_KEY || cfg.mcp.publicKeyPath,
      timeout: opts.timeout || cfg.gthulhuApi.timeout || 30000,
      debug: !!opts.debug,
    });

    await server.start();

    // Graceful shutdown
    const stop = async () => {
      await server.stop();
      process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  });

program.parseAsync(process.argv);
