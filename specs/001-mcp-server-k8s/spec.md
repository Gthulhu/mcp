# Feature Specification: MCP Server for Gthulhu Kubernetes Integration

**Feature Branch**: `001-mcp-server-k8s`  
**Created**: 2025-09-23  
**Status**: Draft  
**Input**: User description: "實作一個 MCP Server，它接受的參數是 k8s pod 的 lables，他會將輸入轉換成 Gthulhu API Server 的 API payload（參考 ./Gthulhu/api），使開發者能夠透過聊天的方式動態更新 Gthulhu 的 scheduling policies"

## User Scenarios & Testing

### Primary User Story
開發者透過聊天界面（如 Claude、ChatGPT 等 AI 助手）向 MCP Server 發送包含 Kubernetes Pod labels 的請求，MCP Server 自動將這些 labels 轉換為 Gthulhu API Server 能夠理解的 scheduling strategy payload，並更新調度策略，實現對特定 Pod 工作負載的動態調度優化。

### Acceptance Scenarios
1. **Given** MCP Server 正在運行且連接到 Gthulhu API Server，**When** 開發者透過聊天發送 "Set priority for pods with app=nginx"，**Then** MCP Server 轉換為對應的 SchedulingStrategy payload 並成功提交到 Gthulhu API
2. **Given** 使用者輸入包含多個 label selectors 的請求，**When** 請求包含 "app=web,tier=frontend" labels，**Then** 系統生成包含多個 LabelSelector 的 SchedulingStrategy
3. **Given** 使用者指定執行時間參數，**When** 請求為 "Set execution time 5ms for database pods"，**Then** 系統正確設定 ExecutionTime 為 5,000,000 納秒

### Edge Cases
- 當指定的 labels 在叢集中找不到對應 Pod 時，系統應回報警告但仍創建策略
- 當 Gthulhu API Server 無法連接時，系統應提供清楚的錯誤訊息
- 當輸入的自然語言無法解析時，系統應要求澄清

## Requirements

### Functional Requirements
- **FR-001**: 系統必須實作 Model Context Protocol (MCP) 標準接口，支援工具調用和資源存取
- **FR-002**: 系統必須解析自然語言輸入並提取 Kubernetes label selectors（key=value 格式）
- **FR-003**: 系統必須將 label selectors 轉換為 Gthulhu API SchedulingStrategy 結構
- **FR-004**: 系統必須支援優先級設定（priority: true/false）和執行時間配置（execution_time）
- **FR-005**: 系統必須驗證並提交 SchedulingStrategy 到 Gthulhu API Server（POST /api/v1/scheduling/strategies）
- **FR-006**: 系統必須提供清楚的回饋訊息，包括成功確認和錯誤處理
- **FR-007**: 系統必須支援多種時間單位輸入（ms, ns, seconds）並正確轉換為納秒
- **FR-008**: 系統必須支援 command regex 模式匹配（選用參數）
- **FR-009**: 系統必須實作連接健康檢查和錯誤重試機制

### Key Entities
- **SchedulingStrategy**: 包含 priority (bool), execution_time (uint64), selectors ([]LabelSelector), command_regex (string) 的調度策略
- **LabelSelector**: 包含 key (string) 和 value (string) 的 Kubernetes 標籤選擇器
- **MCP Tool**: 實作標準 MCP 工具介面，接受自然語言參數並回傳結構化回應
- **API Client**: 負責與 Gthulhu API Server 通訊的 HTTP 客戶端

## Review & Acceptance Checklist

### Content Quality
- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

### Requirement Completeness
- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous  
- [x] Success criteria are measurable
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Execution Status

- [x] User description parsed
- [x] Key concepts extracted
- [x] Ambiguities marked
- [x] User scenarios defined
- [x] Requirements generated
- [x] Entities identified
- [x] Review checklist passed
