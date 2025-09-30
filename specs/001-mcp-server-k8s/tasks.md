# Tasks: MCP Server for Gthulhu Kubernetes Integration

**Input**: Design documents from `/home/ian/gthulhu-mcp/specs/001-mcp-server-k8s/`
**Prerequisites**: plan.md (required), research.md, data-model.md, contracts/

## Format: `[ID] [P?] Description`
- **[P]**: Can run in parallel (different files, no dependencies)
- Include exact file paths in descriptions

## Path Conventions
- **Single project**: `src/`, `tests/` at repository root
- Paths shown below follow Node.js/TypeScript project structure

## Phase 3.1: Setup
- [x] T001 Create Node.js TypeScript project structure with src/, tests/, dist/ directories
- [x] T002 Initialize package.json with @modelcontextprotocol/sdk, axios, zod, commander, winston dependencies
- [x] T003 [P] Configure TypeScript (tsconfig.json), ESLint (.eslintrc.js), and Prettier (.prettierrc)
- [x] T004 [P] Setup Jest configuration (jest.config.js) with TypeScript support and coverage reporting
- [x] T005 [P] Create basic npm scripts (build, test, dev, start) in package.json

## Phase 3.2: Tests First (TDD) ⚠️ MUST COMPLETE BEFORE 3.3
**CRITICAL: These tests MUST be written and MUST FAIL before ANY implementation**
- [ ] T006 [P] Contract test for MCP update_scheduling_strategy tool in tests/contract/mcp-tool.test.ts
- [ ] T007 [P] Contract test for Gthulhu API /api/v1/scheduling/strategies endpoint in tests/contract/gthulhu-api.test.ts
- [ ] T008 [P] Integration test for label parsing from natural language in tests/integration/label-parsing.test.ts
- [ ] T009 [P] Integration test for time conversion (ms/us/s to nanoseconds) in tests/integration/time-conversion.test.ts
- [ ] T010 [P] Integration test for end-to-end MCP tool call flow in tests/integration/e2e-mcp.test.ts
- [ ] T011 [P] Integration test for Gthulhu API integration in tests/integration/gthulhu-integration.test.ts

## Phase 3.3: Core Implementation (ONLY after tests are failing)
- [ ] T012 [P] SchedulingStrategy model with validation in src/models/SchedulingStrategy.ts
- [ ] T013 [P] LabelSelector model with validation in src/models/LabelSelector.ts
- [ ] T014 [P] MCPToolRequest and MCPToolResponse models in src/models/MCPTypes.ts
- [ ] T015 [P] Configuration model with validation in src/models/Configuration.ts
- [ ] T016 [P] Natural language parser service in src/services/LanguageParser.ts
- [ ] T017 [P] Time conversion utility service in src/services/TimeConverter.ts
- [ ] T018 [P] Gthulhu API client service in src/services/GthulhuApiClient.ts
- [ ] T019 MCP tool handler that orchestrates parsing and API calls in src/services/MCPToolHandler.ts
- [ ] T020 MCP server main implementation in src/index.ts
- [ ] T021 CLI command interface using commander.js in src/cli.ts
- [ ] T022 Configuration loader with environment variable support in src/lib/config.ts

## Phase 3.4: Integration
- [ ] T023 Winston logger configuration with structured JSON output in src/lib/logger.ts
- [ ] T024 HTTP client with retry logic and timeout handling in src/lib/http-client.ts
- [ ] T025 Error handling middleware and custom error types in src/lib/errors.ts
- [ ] T026 Input validation using Zod schemas in src/lib/validation.ts
- [ ] T027 Environment variable and configuration file integration

## Phase 3.5: Polish
- [ ] T028 [P] Unit tests for SchedulingStrategy model in tests/unit/models/SchedulingStrategy.test.ts
- [ ] T029 [P] Unit tests for language parser service in tests/unit/services/LanguageParser.test.ts
- [ ] T030 [P] Unit tests for time converter service in tests/unit/services/TimeConverter.test.ts
- [ ] T031 [P] Unit tests for Gthulhu API client in tests/unit/services/GthulhuApiClient.test.ts
- [ ] T032 [P] Performance tests for <100ms response time target in tests/performance/response-time.test.ts
- [ ] T033 [P] Memory usage tests for <50MB target in tests/performance/memory-usage.test.ts
- [ ] T034 [P] Concurrent request handling tests in tests/performance/concurrency.test.ts
- [ ] T035 [P] Create comprehensive README.md with installation and usage instructions
- [ ] T036 [P] Create example configuration files (config.example.json)
- [ ] T037 Code coverage validation and documentation updates
- [ ] T038 Final integration test run following quickstart.md scenarios

## Dependencies
- Setup (T001-T005) before everything
- Tests (T006-T011) before implementation (T012-T027)
- Models (T012-T015) before services (T016-T019)
- Services before main implementation (T020-T022)
- Core implementation before integration (T023-T027)
- Everything before polish (T028-T038)

## Parallel Execution Examples

### Phase 3.1 Setup (T003-T005 can run together):
```bash
# Launch T003-T005 together:
Task: "Configure TypeScript (tsconfig.json), ESLint (.eslintrc.js), and Prettier (.prettierrc)"
Task: "Setup Jest configuration (jest.config.js) with TypeScript support and coverage reporting"
Task: "Create basic npm scripts (build, test, dev, start) in package.json"
```

### Phase 3.2 Contract Tests (T006-T011 can run together):
```bash
# Launch T006-T011 together:
Task: "Contract test for MCP update_scheduling_strategy tool in tests/contract/mcp-tool.test.ts"
Task: "Contract test for Gthulhu API /api/v1/scheduling/strategies endpoint in tests/contract/gthulhu-api.test.ts"
Task: "Integration test for label parsing from natural language in tests/integration/label-parsing.test.ts"
Task: "Integration test for time conversion (ms/us/s to nanoseconds) in tests/integration/time-conversion.test.ts"
Task: "Integration test for end-to-end MCP tool call flow in tests/integration/e2e-mcp.test.ts"
Task: "Integration test for Gthulhu API integration in tests/integration/gthulhu-integration.test.ts"
```

### Phase 3.3 Models (T012-T015 can run together):
```bash
# Launch T012-T015 together:
Task: "SchedulingStrategy model with validation in src/models/SchedulingStrategy.ts"
Task: "LabelSelector model with validation in src/models/LabelSelector.ts"
Task: "MCPToolRequest and MCPToolResponse models in src/models/MCPTypes.ts"
Task: "Configuration model with validation in src/models/Configuration.ts"
```

### Phase 3.3 Services (T016-T018 can run together):
```bash
# Launch T016-T018 together:
Task: "Natural language parser service in src/services/LanguageParser.ts"
Task: "Time conversion utility service in src/services/TimeConverter.ts"
Task: "Gthulhu API client service in src/services/GthulhuApiClient.ts"
```

### Phase 3.5 Unit Tests (T028-T031 can run together):
```bash
# Launch T028-T031 together:
Task: "Unit tests for SchedulingStrategy model in tests/unit/models/SchedulingStrategy.test.ts"
Task: "Unit tests for language parser service in tests/unit/services/LanguageParser.test.ts"
Task: "Unit tests for time converter service in tests/unit/services/TimeConverter.test.ts"
Task: "Unit tests for Gthulhu API client in tests/unit/services/GthulhuApiClient.test.ts"
```

## Validation Checklist
*GATE: Checked before task execution*

- [x] All contracts have corresponding tests (T006-T007 for mcp-tool.md and gthulhu-api.md)
- [x] All entities have model tasks (T012-T015 for SchedulingStrategy, LabelSelector, MCPTypes, Configuration)
- [x] All tests come before implementation (Phase 3.2 before Phase 3.3)
- [x] Parallel tasks truly independent (different files, no shared dependencies)
- [x] Each task specifies exact file path
- [x] No task modifies same file as another [P] task

## Task Generation Rules Applied

1. **From Contracts**:
   - mcp-tool.md → T006 contract test task [P]
   - gthulhu-api.md → T007 contract test task [P]
   
2. **From Data Model**:
   - SchedulingStrategy → T012 model creation task [P]
   - LabelSelector → T013 model creation task [P]
   - MCPToolRequest/Response → T014 model creation task [P]
   - Configuration → T015 model creation task [P]
   
3. **From Quickstart Scenarios**:
   - Label parsing → T008 integration test [P]
   - Time conversion → T009 integration test [P]
   - End-to-end flow → T010 integration test [P]
   - Gthulhu API integration → T011 integration test [P]

4. **Ordering Applied**:
   - Setup → Tests → Models → Services → Main Implementation → Integration → Polish
   - TDD: All tests (T006-T011) before implementation (T012-T027)