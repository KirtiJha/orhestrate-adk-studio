/**
 * Orchestrate ADK Studio - Type Definitions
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

// Tool binding types from Orchestrate API
export interface ToolBindingOpenAPI {
  http_method?: string;
  http_path?: string;
  security?: unknown[];
  servers?: string[];
  connection_id?: string | null;
}

export interface ToolBindingPython {
  module?: string;
  function?: string;
}

export interface ToolBindingMCP {
  tool_name?: string;
  server_url?: string;
}

// Flow model types for agentic workflow visualization
export type FlowNodeKind = 
  | 'start' | 'end' | 'tool' | 'agent' | 'branch' | 'foreach' 
  | 'loop' | 'prompt' | 'script' | 'docproc' | 'decisions' 
  | 'user' | 'userflow' | 'user_flow' | 'timer';

export interface FlowNodeSpec {
  kind: FlowNodeKind;
  name?: string;
  display_name?: string;
  description?: string;
  tool?: string;          // Tool name for tool-type nodes
  agent?: string;         // Agent name for agent-type nodes
  input_schema?: ToolSchema;
  output_schema?: ToolSchema;
  condition?: string;     // For branch nodes
  [key: string]: unknown; // Allow additional spec fields
}

export interface FlowNode {
  spec: FlowNodeSpec;
  [key: string]: unknown;
}

export interface FlowEdge {
  start: string;
  end: string;
  id?: string;
  condition?: string;
}

export interface FlowModel {
  nodes: Record<string, FlowNode>;
  edges: FlowEdge[];
  schemas?: Record<string, unknown>;
  metadata?: Record<string, unknown>;
}

export interface FlowToolBinding {
  flow_id?: string;
  model?: FlowModel;
}

export interface ToolBinding {
  openapi?: ToolBindingOpenAPI;
  python?: ToolBindingPython;
  mcp?: ToolBindingMCP;
  flow?: FlowToolBinding;
}

// Tool types from Orchestrate API
export interface Tool {
  id: string;
  name: string;
  display_name?: string;
  displayName?: string;
  description?: string;
  type?: 'python' | 'openapi' | 'mcp' | 'custom' | 'flow';
  kind?: 'python' | 'openapi' | 'mcp' | 'flow';
  status?: 'draft' | 'live';
  version?: number;
  versionLabel?: number;
  toolkit_id?: string | null;
  toolkitId?: string;
  toolkitName?: string;
  parameters?: ToolParameter[];
  inputSchema?: ToolSchema;
  outputSchema?: ToolSchema;
  input_schema?: ToolSchema;
  output_schema?: ToolSchema;
  binding?: ToolBinding;
  connectionId?: string;
  connectionName?: string;
  connection_name?: string;
  app_id?: string;
  tenant_id?: string;
  permission?: string;
  restrictions?: string;
  is_async?: boolean;
  bundled_agent_id?: string | null;
  tags?: string[] | null;
  created_by?: string;
  created_by_username?: string;
  createdBy?: string;
  created_on?: string;
  createdOn?: string;
  updated_at?: string;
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
  tools?: string[] | ToolkitTool[] | null;  // Can be array of IDs or tool objects
  toolsCount?: number;
  connectionId?: string;
  connectionName?: string;
  mcp?: MCPConfig;  // Actual API field name
  mcpConfig?: MCPConfig;  // Legacy field name
  tenant_id?: string;
  created_by?: string;
  created_by_username?: string;
  createdBy?: string;
  created_on?: string;
  createdOn?: string;
  updated_at?: string;
  updatedAt?: string;
}

export interface ToolkitTool {
  id: string;
  name: string;
  displayName?: string;
}

export interface MCPConfig {
  source?: 'public-registry' | 'files' | 'url' | string;
  serverUrl?: string;
  transport?: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  tools?: string[];  // Tool filter patterns like ["*"]
  connections?: {
    name?: string;  // Connection ID
  };
}

// Connection types from Orchestrate API
export interface ConnectionEnvironment {
  kind?: string;
  type?: 'team' | 'personal' | 'member';
  server_url?: string;
  configured?: boolean;
}

export interface Connection {
  id: string;
  app_id?: string;
  connection_id?: string;
  name: string;
  displayName?: string;
  description?: string;
  icon?: string;
  type?: 'team' | 'personal';
  kind?: string;  // key_value, oauth, basic, api_key, bearer, oauth_auth_code_flow, etc.
  connection_type?: string;  // Alternative field name from some API endpoints
  security_scheme?: string;  // bearer_token, api_key, oauth2, basic, etc. (actual API field)
  auth_type?: string | null;
  preference?: 'team' | 'personal';
  environment?: 'draft' | 'live';
  server_url?: string;
  sso?: boolean;
  credentials_entered?: boolean;
  status?: 'configured' | 'pending' | 'active' | 'inactive' | 'error';
  configured?: boolean;
  credentials?: Record<string, string>;
  createdBy?: string;
  created_on?: string;
  createdOn?: string;
  updatedAt?: string;
  // Environment-specific configurations
  environments?: {
    draft?: ConnectionEnvironment;
    live?: ConnectionEnvironment;
  };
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
  // Git-specific info
  hasChanges?: boolean;
  aheadBehind?: { ahead: number; behind: number };
}

export interface RepositoryComponent {
  id: string; // Unique identifier (type + path or generated)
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
  
  // Dependencies - what this component requires
  dependencies?: ComponentDependency[];
  
  // Tool-specific properties
  toolKind?: 'python' | 'openapi' | 'mcp';
  toolConnection?: string; // Connection name this tool uses
  toolRequirementsFile?: string; // Path to requirements.txt for this tool
  toolPackageRoot?: string; // Package root directory for Python tools with local dependencies
  
  // Agent-specific properties
  agentStyle?: string;
  llm?: string;
  toolsCount?: number;
  agentTools?: string[]; // List of tool names this agent uses
  agentToolkits?: string[]; // List of toolkit names this agent uses
  agentCollaborators?: string[]; // List of collaborator agent names
  
  // Toolkit-specific properties
  toolkitKind?: 'mcp' | 'openapi' | 'langflow';
  toolkitToolsCount?: number;
  toolkitConnection?: string; // Connection name this toolkit uses
  
  // Connection-specific properties
  connectionKind?: string;
  connectionType?: 'team' | 'personal';
}

// Dependency tracking
export interface ComponentDependency {
  name: string;
  type: "agent" | "toolkit" | "tool" | "connection";
  required: boolean;
  existsInRepo: boolean;
  existsInEnvironment?: boolean;
}

// Import validation result
export interface ImportValidationResult {
  canImport: boolean;
  importOrder: ImportOrderItem[];
  missingDependencies: MissingDependency[];
  conflicts: ConflictItem[];
  warnings: string[];
}

export interface ImportOrderItem {
  component: RepositoryComponent;
  order: number;
  dependsOn: string[];
  status: 'pending' | 'ready' | 'blocked' | 'imported';
  blockReason?: string;
  existsInEnvironment?: boolean;
  conflictAction?: 'replace' | 'skip';
}

export interface ConflictItem {
  componentName: string;
  componentType: string;
  existingId?: string;
}

export interface MissingDependency {
  componentName: string;
  componentType: string;
  dependencyName: string;
  dependencyType: string;
  suggestion: string;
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
  totalKnowledgeBases: number;
  totalModels: number;
  activeInstance?: string;
  activeEnvironment?: string;
}

// Draft/Live environment for components
export type ComponentEnvironment = 'draft' | 'live';

// Knowledge Base types
export interface KnowledgeBaseVectorIndex {
  embeddings_model_name?: string;
  chunk_size?: number;
  chunk_overlap?: number;
  status?: string;
  status_msg?: string | null;
  top_k?: number;
  extraction_strategy?: string;
}

export interface KnowledgeBaseGenerationConfig {
  prompt_instruction?: string;
  max_docs_passed_to_llm?: number;
  generated_response_length?: string;
  display_text_no_results_found?: string;
  display_text_connectivity_issue?: string;
  idk_message?: string;
  enabled?: boolean;
}

export interface KnowledgeBaseConversationalSearch {
  language?: string;
  index_config?: unknown[];
  generation?: KnowledgeBaseGenerationConfig;
  query_rewrite?: { enabled?: boolean };
  confidence_thresholds?: {
    retrieval_confidence_threshold?: string;
    response_confidence_threshold?: string;
  };
  citations?: {
    citation_title?: string;
    citations_shown?: number;
  };
  hap_filtering?: {
    output?: {
      enabled?: boolean;
      threshold?: number;
    };
  };
  query_source?: string;
  agent_query_description?: string;
  supports_full_document?: boolean;
}

export interface KnowledgeBaseAgentReference {
  id: string;
  display_name: string;
}

export interface KnowledgeBase {
  id: string;
  tenant_id?: string;
  name: string;
  display_name?: string;
  displayName?: string; // alias for display_name
  description?: string;
  prioritize_built_in_index?: boolean;
  created_by?: string;
  updated_at?: string;
  updatedAt?: string; // alias for updated_at
  createdAt?: string;
  representation?: string;
  status?: string;
  documentCount?: number;
  vector_index?: KnowledgeBaseVectorIndex;
  conversational_search_tool?: KnowledgeBaseConversationalSearch;
  agent_references?: KnowledgeBaseAgentReference[];
}

// Model types for LLM management
export interface Model {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  modelType?: 'chat' | 'embedding';
  isCustom?: boolean;
  recommended?: boolean;
  tags?: string[];
  providerConfig?: Record<string, unknown>;
  config?: Record<string, unknown>;
  connectionId?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ModelListEntry {
  id?: string;
  name: string;
  label?: string;
  description?: string;
  isCustom?: boolean;
  recommended?: boolean;
  type?: string;
  tags?: string[];
  lifecycle?: Array<{ id: string; start_date: string }>;
}

export interface ModelListResponse {
  resources: ModelListEntry[];
}