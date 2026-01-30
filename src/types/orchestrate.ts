/**
 * Orchestrate ADK Dashboard - Type Definitions
 */

// Environment types - matches `orchestrate env list` output
// Each environment represents a server/deployment you can connect to
export interface OrchestrateEnvironment {
  name: string;           // e.g., "local", "cio", "phase2"
  url: string;            // e.g., "http://localhost:4321", "https://api.cio.watson-orchestrate.ibm.com"
  type: 'local' | 'ibm_iam' | 'mcsp' | 'mcsp_v1' | 'mcsp_v2' | 'cpd';
  apiKey?: string;        // API key for authentication
  isActive: boolean;      // Is this the currently active environment?
  isConnected?: boolean;  // Is the dashboard connected to this environment?
  lastActivated?: string; // ISO timestamp of last activation
  createdAt?: string;     // ISO timestamp when added
}

// Configuration for adding a new environment
export interface EnvironmentConfig {
  name: string;
  url: string;
  type: 'local' | 'ibm_iam' | 'mcsp' | 'mcsp_v1' | 'mcsp_v2' | 'cpd';
  apiKey?: string;
}

// Legacy Instance types - kept for backward compatibility during migration
// TODO: Remove after full migration to environments
export interface OrchestrateInstance {
  id: string;
  name: string;
  apiEndpoint: string;
  apiKey: string;
  authorizationUrl?: string;
  entitlementKey?: string;
  deploymentType?: 'local' | 'cloud' | 'ibm_cloud' | 'aws' | 'cpd';
  authenticationType?: 'local' | 'ibm_iam' | 'mcsp' | 'cpd';
  environments?: OrchestrateEnvironment[];
  activeEnvironment?: string;
  isConnected?: boolean;
  createdAt: string;
  lastConnected?: string;
}

export interface InstanceConfig {
  name: string;
  apiEndpoint: string;
  apiKey: string;
  authorizationUrl?: string;
  entitlementKey?: string;
  deploymentType?: 'local' | 'cloud' | 'ibm_cloud' | 'aws' | 'cpd';
  authenticationType?: 'local' | 'ibm_iam' | 'mcsp' | 'cpd';
}

// Agent types from Orchestrate API
export interface Agent {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  status?: 'draft' | 'live' | 'disabled';
  version?: number;
  versionLabel?: number;
  tools?: AgentTool[];
  collaborators?: string[];
  llmConfig?: LLMConfig;
  createdBy?: string;
  createdOn?: string;
  updatedBy?: string;
  updatedAt?: string;
  tenantId?: string;
}

export interface AgentTool {
  toolId: string;
  versionLabel?: number;
  toolVersionId?: string;
  name: string;
  displayName?: string;
  agentId?: string;
}

export interface LLMConfig {
  model: string;
  temperature?: number;
  maxTokens?: number;
}

// Tool types from Orchestrate API
export interface Tool {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  type?: 'python' | 'openapi' | 'mcp' | 'custom' | 'flow';
  kind?: 'python' | 'openapi' | 'mcp' | 'flow';
  status?: 'draft' | 'live';
  version?: number;
  versionLabel?: number;
  toolkitId?: string;
  toolkitName?: string;
  parameters?: ToolParameter[];
  inputSchema?: ToolSchema;
  outputSchema?: ToolSchema;
  input_schema?: ToolSchema;
  output_schema?: ToolSchema;
  connectionId?: string;
  connectionName?: string;
  connection_name?: string;
  app_id?: string;
  createdBy?: string;
  createdOn?: string;
  updatedAt?: string;
}

export interface ToolSchema {
  type?: string;
  properties?: Record<string, ToolSchemaProperty>;
  required?: string[];
  description?: string;
  additionalProperties?: boolean;
}

export interface ToolSchemaProperty {
  type: string;
  description?: string;
  default?: unknown;
  enum?: string[];
  items?: ToolSchemaProperty;
  properties?: Record<string, ToolSchemaProperty>;
  required?: string[];
}

export interface ToolParameter {
  name: string;
  type: string;
  description?: string;
  required: boolean;
  default?: unknown;
}

// Toolkit types from Orchestrate API
export interface Toolkit {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  kind?: 'mcp' | 'openapi' | 'custom';
  status?: 'draft' | 'live';
  version?: number;
  versionLabel?: number;
  tools?: ToolkitTool[];
  toolsCount?: number;
  connectionId?: string;
  connectionName?: string;
  mcpConfig?: MCPConfig;
  createdBy?: string;
  createdOn?: string;
  updatedAt?: string;
}

export interface ToolkitTool {
  id: string;
  name: string;
  displayName?: string;
}

export interface MCPConfig {
  source: "files" | "url";
  serverUrl?: string;
  transport?: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
}

// Connection types from Orchestrate API
export interface Connection {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  type?: 'team' | 'personal';
  kind?: 'key_value' | 'oauth' | 'basic';
  status?: 'configured' | 'pending' | 'active' | 'inactive' | 'error';
  configured?: boolean;
  credentials?: Record<string, string>;
  createdBy?: string;
  createdOn?: string;
  updatedAt?: string;
}

// Repository types
export interface Repository {
  id: string;
  name: string;
  path: string;
  type: "local" | "remote";
  remoteUrl?: string;
  branch?: string;
  addedAt?: string;
  lastScanned?: string;
  components: RepositoryComponent[];
}

export interface RepositoryComponent {
  name: string;
  displayName?: string;
  description?: string;
  type: "agent" | "toolkit" | "tool" | "connection";
  path: string;
  configFile: string;
  status: "available" | "imported" | "modified" | "error";
  importError?: string;
  version?: string;
  lastModified?: string;
  config?: Record<string, unknown>; // Parsed config from YAML file
  
  // Tool-specific properties
  toolKind?: 'python' | 'openapi' | 'mcp';
  
  // Agent-specific properties
  agentStyle?: string;
  llm?: string;
  toolsCount?: number;
  
  // Toolkit-specific properties
  toolkitKind?: 'mcp' | 'openapi' | 'langflow';
  toolkitToolsCount?: number;
  
  // Connection-specific properties
  connectionKind?: string;
  connectionType?: 'team' | 'personal';
}

// Import types
export interface ImportProgress {
  total: number;
  completed: number;
  current?: string;
  status: 'pending' | 'importing' | 'complete' | 'error';
}

export interface ImportResult {
  componentName: string;
  componentType: string;
  success: boolean;
  message?: string;
  error?: string;
}

// API Response types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
}

// CLI Command types
export interface CLICommand {
  command: string;
  description: string;
  args?: string[];
  options?: CLIOption[];
  example?: string;
}

export interface CLIOption {
  name: string;
  alias?: string;
  description: string;
  required?: boolean;
  type: "string" | "boolean" | "number";
}

// Dashboard state
export interface DashboardStats {
  totalAgents: number;
  totalTools: number;
  totalToolkits: number;
  totalConnections: number;
  activeInstance?: string;
  activeEnvironment?: string;
}

// Draft/Live environment for components
export type ComponentEnvironment = 'draft' | 'live';

// Knowledge Base types
export interface KnowledgeBase {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  status?: string;
  documentCount?: number;
  createdAt?: string;
  updatedAt?: string;
}