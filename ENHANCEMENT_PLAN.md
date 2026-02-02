# 🎯 Orchestrate ADK Dashboard Enhancement Plan

> **Last Updated:** February 2026  
> **Status:** Phase 1 Complete, Phase 2 Complete (Core Features)

---

## Current State Summary

The dashboard currently supports:
- ✅ **List** operations for agents, tools, toolkits, connections
- ✅ Environment management (CLI sync, connect/disconnect)
- ✅ Basic CRUD in `OrchestrateClient` (create, update, delete methods exist)
- ✅ Knowledge Bases page with list, detail view, delete
- ✅ Models page with chat & embedding models tabs
- ✅ Channels page with webchat embed generator

---

## **Phase 1: Core CRUD Operations** ✅ COMPLETED

*Goal: Enable full lifecycle management from UI*

### 1.1 Agents Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| Create/Import Agent | `orchestrate agents import -f <file>` | `POST /v1/orchestrate/agents` | ✅ Complete |
| Remove Agent | `orchestrate agents remove -n <name> -k <kind>` | `DELETE /v1/orchestrate/agents/{id}` | ✅ Complete |
| Export Agent | `orchestrate agents export -n <name> -o <path>` | Agent data + YAML | ✅ Complete |
| **Deploy Agent** | `orchestrate agents deploy -n <name>` | `POST /v1/orchestrate/agents/{id}/releases` | ✅ Complete |
| **Undeploy Agent** | `orchestrate agents undeploy -n <name>` | `POST /v1/orchestrate/agents/{id}/releases/{version}/undeploy` | ✅ Complete |
| Get Agent Status | N/A | `GET /v1/orchestrate/agents/{id}/releases/status` | 🟡 Basic (needs polling) |

**UI Additions Completed:**
- ✅ Agent detail drawer with Edit/Delete/Deploy buttons
- ✅ Import agent modal (file upload or YAML paste)
- ✅ Deploy/Undeploy status indicator per agent
- ✅ "Draft" vs "Live" environment badges
- ✅ LLM column with model name extraction
- ✅ Features column with icon badges (Chat with Docs, Collaborators, Grounding, Context Access)
- ✅ Knowledge Base name lookup (not just IDs)
- ✅ Welcome Content display
- ✅ Agent Settings grid (Context Access, Hide Reasoning, Restrictions, Hidden)
- ✅ Enhanced Metadata (Created By, Updated By, Environments)

**API Routes Created:**
- ✅ `POST /api/orchestrate/agents/import`
- ✅ `DELETE /api/orchestrate/agents/[id]`
- ✅ `POST /api/orchestrate/agents/[id]/deploy`
- ✅ `GET /api/orchestrate/knowledge-bases`

### 1.2 Tools Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| Import Python Tool | `orchestrate tools import -f <file> -k python` | `POST /v1/tools` | 🟡 API exists, basic UI |
| Import OpenAPI Tool | `orchestrate tools import -f <file> -k openapi` | `POST /v1/tools` | 🟡 API exists, basic UI |
| Remove Tool | `orchestrate tools remove -n <name>` | `DELETE /v1/tools/{id}` | ✅ Complete |
| Export Tool | `orchestrate tools export -n <name> -o <path>` | `GET /v1/tools/{id}/export` | ✅ Complete |
| Auto-discover Tools | `orchestrate tools auto-discover` | AI-assisted | ❌ Future |

**UI Additions Completed:**
- ✅ Tool detail drawer with scroll fix
- ✅ Delete confirmation modal
- 🟡 Tool import wizard (basic - needs enhancement for Python/OpenAPI types)

**API Routes Created:**
- ✅ `GET /api/orchestrate/tools/[id]`
- ✅ `DELETE /api/orchestrate/tools/[id]`

### 1.3 Toolkits Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| Create/Add Toolkit | `orchestrate toolkits add -f <file>` | `POST /v1/toolkits` | 🟡 API exists, basic UI |
| Remove Toolkit | `orchestrate toolkits remove -n <name>` | `DELETE /v1/toolkits/{id}` | ✅ Complete |
| Export Toolkit | `orchestrate toolkits export -n <name>` | Download artifact | ✅ Complete |
| **MCP Toolkit Display** | `orchestrate toolkits add` (MCP type) | POST with mcp config | ✅ Complete |

**UI Additions Completed:**
- ✅ MCP configuration display in toolkit details
- ✅ Tool name lookup for toolkit tools
- ✅ Detail drawer with scroll fix

**API Routes Created:**
- ✅ `GET /api/orchestrate/toolkits/[id]`
- ✅ `DELETE /api/orchestrate/toolkits/[id]`

### 1.4 Connections Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| Add Connection | `orchestrate connections add -f <file>` | `POST /v1/connections/applications` | 🟡 API exists |
| Remove Connection | `orchestrate connections remove` | `DELETE /v1/connections/applications/{id}` | 🟡 API exists |
| Configure Connection | `orchestrate connections configure` | POST configurations | 🟡 API exists |
| Set Credentials | `orchestrate connections set-credentials` | POST credentials | 🟡 API exists |
| Export Connection | `orchestrate connections export` | GET + format | ✅ Complete |

**UI Additions Completed:**
- ✅ Connection detail drawer with scroll fix
- 🟡 Connection creation form (needs enhancement)
- 🟡 Configure credentials modal (needs enhancement)

---

## **Phase 2: Advanced Features** ✅ COMPLETED (Core Features)

*Goal: Add Knowledge Bases, Channels, Models pages and advanced CRUD*

### 2.1 Knowledge Bases

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| List Knowledge Bases | `orchestrate knowledge-bases list` | `GET /v1/knowledge-bases` | ✅ API exists |
| Import Knowledge Base | `orchestrate knowledge-bases import -f <file>` | POST | ❌ Not started |
| Upload Documents | Via file references | Multipart upload | ❌ Not started |
| Delete Knowledge Base | `orchestrate knowledge-bases remove` | DELETE | ✅ Implemented |

**UI Additions Completed:**
- ✅ New "Knowledge Bases" page in dashboard sidebar
- ✅ Knowledge base list with search/filter
- ✅ Knowledge base detail drawer
- ❌ Knowledge base creation wizard
- ❌ Document upload interface
- ❌ External index configuration (Milvus, Elasticsearch)

**API Routes Created:**
- ✅ `GET /api/orchestrate/knowledge-bases` (existing)
- ✅ `GET /api/orchestrate/knowledge-bases/[id]`
- ✅ `DELETE /api/orchestrate/knowledge-bases/[id]`

### 2.2 Channels Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| List Channels | `orchestrate channels list` | `GET /v1/agents/{id}/environments/{env}/channels` | 🟡 API available |
| Create Channel | `orchestrate channels create` | POST channels | ❌ Not started |
| **Generate Webchat Embed** | `orchestrate channels webchat embed` | Special endpoint | ✅ Implemented (UI generator) |
| Channel Types | Twilio WhatsApp, Slack, Facebook, Genesys | Various | 🟡 Info provided |

**UI Additions Completed:**
- ✅ New "Channels" page in dashboard sidebar
- ✅ Webchat embed code generator with configuration
- ✅ Copy-to-clipboard for embed scripts
- ✅ Full HTML example generation
- ✅ Security notice and CLI guidance
- ❌ Channel list from API (future)
- ❌ Channel creation forms (future)

### 2.3 Models Management

| Feature | CLI Command | API Endpoint | Status |
|---------|-------------|--------------|--------|
| List Models | `orchestrate models list` | `GET /v1/models` | ✅ Implemented |
| List Embeddings | - | `GET /v1/models/list/embeddings` | ✅ Implemented |
| Import Model | `orchestrate models import -f <file>` | `POST /v1/models` | ❌ Not started |
| Remove Model | `orchestrate models remove` | `DELETE /v1/models/{id}` | ❌ Not started |

**UI Additions Completed:**
- ✅ New "Models" page showing available LLMs
- ✅ Chat models and Embedding models tabs
- ✅ Model detail drawer
- ❌ Model configuration for custom providers
- ❌ Model usage statistics (if available)

### 2.4 Export Functionality

| Feature | Status |
|---------|--------|
| Export Agent to YAML | ✅ Complete |
| Export Tool to file | ✅ Complete |
| Export Toolkit | ✅ Complete |
| Export Connection | ✅ Complete |

**API Routes Created:**
- ✅ `GET /api/orchestrate/agents/[id]/export`
- ✅ `GET /api/orchestrate/tools/[id]/export`
- ✅ `GET /api/orchestrate/toolkits/[id]/export`
- ✅ `GET /api/orchestrate/connections/[id]/export`

**UI Additions:**
- ✅ Export button in Agent detail sheet
- ✅ Export button in Tool detail sheet
- ✅ Export button in Toolkit detail sheet
- ✅ Export button in Connection detail sheet
- ✅ Downloads as YAML file
- ✅ Connection export excludes credentials for security

---

## **Phase 3: Voice & Phone Integration** ❌ NOT STARTED

*Goal: Enable voice/phone channel configurations*

### 3.1 Voice Configurations

| Feature | CLI Command | Status |
|---------|-------------|--------|
| List Voice Configs | `orchestrate voice-configs list` | ❌ Future |
| Import Voice Config | `orchestrate voice-configs import` | ❌ Future |

### 3.2 Phone Configurations

| Feature | CLI Command | Status |
|---------|-------------|--------|
| List Phone Configs | `orchestrate phone list` | ❌ Future |
| Create Phone Config | `orchestrate phone create` | ❌ Future |
| Attach/Detach Agent | `orchestrate phone attach/detach` | ❌ Future |

---

## **Phase 4: Developer Experience** ❌ NOT STARTED

*Goal: Quality of life improvements*

### 4.1 Evaluations

| Feature | CLI Command | Status |
|---------|-------------|--------|
| Run Evaluations | `orchestrate evaluations evaluate` | ❌ Advanced feature |
| Generate Test Cases | `orchestrate evaluations generate` | ❌ Advanced feature |
| Red Teaming | `orchestrate red-teaming` | ❌ Advanced feature |

### 4.2 Dashboard Improvements

| Feature | Status |
|---------|--------|
| Agent YAML Editor | ❌ Not started |
| Activity Log | ❌ Not started |
| Bulk Operations | ❌ Not started |
| Global Search | ❌ Not started |
| Dark Mode | ✅ Already supported |
| Keyboard Shortcuts | ❌ Not started |

---

## 📋 Implementation Progress

### Sprint 1 (Phase 1) ✅ COMPLETED
- [x] Agent detail page with Edit/Delete
- [x] Deploy/Undeploy buttons
- [x] Import agent modal
- [x] Knowledge base name lookup
- [x] Enhanced agent table columns (LLM, KB, Features)
- [x] Detail sheet scroll fixes

### Sprint 2 (Phase 2) 🔄 IN PROGRESS
- [ ] Knowledge Bases page
- [ ] Channels page with webchat embed generator
- [ ] Models page
- [ ] Tool import wizard enhancement
- [ ] Toolkit creation wizard
- [ ] MCP toolkit configuration form
- [ ] Export functionality

### Sprint 3 (Phase 3) ❌ NOT STARTED
- [ ] Voice configurations
- [ ] Phone configurations

### Sprint 4 (Phase 4) ❌ NOT STARTED
- [ ] Activity log
- [ ] Bulk operations
- [ ] Search improvements
- [ ] YAML editor

---

## 🔧 Technical Implementation Notes

### API Client Methods Available

```typescript
// Already implemented in OrchestrateClient:
✅ listAgents(): Promise<Agent[]>
✅ getAgent(id: string): Promise<Agent>
✅ createAgent(agent: AgentCreate): Promise<Agent>
✅ deleteAgent(id: string): Promise<void>
✅ deployAgent(id: string): Promise<DeploymentResult>
✅ undeployAgent(id: string): Promise<void>

✅ listTools(): Promise<Tool[]>
✅ getTool(id: string): Promise<Tool>
✅ deleteTool(id: string): Promise<void>

✅ listToolkits(): Promise<Toolkit[]>
✅ getToolkit(id: string): Promise<Toolkit>
✅ deleteToolkit(id: string): Promise<void>

✅ listConnections(): Promise<Connection[]>
✅ deleteConnection(id: string): Promise<void>

✅ listKnowledgeBases(): Promise<KnowledgeBase[]>
✅ getKnowledgeBase(id: string): Promise<KnowledgeBase>
```

### API Client Methods Needed for Phase 2

```typescript
// Need to add to OrchestrateClient:
❌ createKnowledgeBase(kb: KnowledgeBaseCreate): Promise<KnowledgeBase>
❌ deleteKnowledgeBase(id: string): Promise<void>
❌ uploadDocument(kbId: string, file: File): Promise<Document>

❌ listModels(): Promise<Model[]>
❌ getModel(id: string): Promise<Model>

❌ listChannels(agentId: string, env: string): Promise<Channel[]>
❌ createChannel(channel: ChannelCreate): Promise<Channel>
❌ generateWebchatEmbed(agentId: string, env: string): Promise<EmbedConfig>

❌ exportAgent(id: string): Promise<Blob>
❌ exportTool(id: string): Promise<Blob>
❌ exportToolkit(id: string): Promise<Blob>
```

### API Routes Needed for Phase 2

```
# Knowledge Bases
POST /api/orchestrate/knowledge-bases
DELETE /api/orchestrate/knowledge-bases/[id]
POST /api/orchestrate/knowledge-bases/[id]/documents

# Models
GET  /api/orchestrate/models
GET  /api/orchestrate/models/[id]

# Channels
GET  /api/orchestrate/agents/[id]/channels
POST /api/orchestrate/agents/[id]/channels
POST /api/orchestrate/agents/[id]/channels/webchat-embed

# Export
GET  /api/orchestrate/agents/[id]/export
GET  /api/orchestrate/tools/[id]/export
GET  /api/orchestrate/toolkits/[id]/export
```

---

## 🎯 Highest Impact Features for Phase 2

1. **Knowledge Bases Page** - RAG is a key capability, agents already reference KBs
2. **Webchat Embed Generator** - Immediate value for testing agents
3. **Models Page** - See available LLMs and their configurations
4. **Export Functionality** - Complete the development workflow

---

## 📚 Resources

- **ADK Documentation:** Use `wxo-docs` MCP server for API references
- **ADK Codebase:** https://github.com/ibm/ibm-watsonx-orchestrate-adk/
- **CLI Reference:** `orchestrate --help` for all available commands
