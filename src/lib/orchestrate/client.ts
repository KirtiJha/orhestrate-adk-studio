/**
 * Orchestrate API Client
 * Handles all communication with IBM watsonx Orchestrate REST API
 * 
 * SECURITY:
 * - Logging sanitized to prevent credential exposure
 * - API keys never logged, only masked versions
 */

import type {
  OrchestrateInstance,
  Agent,
  Tool,
  Toolkit,
  Connection,
  OrchestrateEnvironment,
  ApiResponse,
  KnowledgeBase,
  Model,
  ModelListResponse,
} from "@/types/orchestrate";
import { maskApiKey } from "@/lib/security";

// API version - Orchestrate API uses v1 for most endpoints
const API_VERSION = "v1";
const API_VERSION_V1 = "v1";

/**
 * Secure logger that sanitizes sensitive data
 * In production, logs are minimized; in development, only errors/warnings logged
 * Set DEBUG_ORCHESTRATE=true to enable verbose logging
 */
const secureLog = {
  info: (message: string, ...args: unknown[]) => {
    // Only log in development with DEBUG_ORCHESTRATE flag
    if (process.env.NODE_ENV === 'development' && process.env.DEBUG_ORCHESTRATE === 'true') {
      console.log(`[OrchestrateClient] ${message}`, ...args);
    }
  },
  warn: (message: string, ...args: unknown[]) => {
    console.warn(`[OrchestrateClient] ${message}`, ...args);
  },
  error: (message: string, error?: unknown) => {
    // In production, don't log detailed errors that might contain sensitive data
    if (process.env.NODE_ENV === 'production') {
      console.error(`[OrchestrateClient] ${message}`);
    } else {
      // In development, log more but sanitize
      const sanitizedError = error instanceof Error 
        ? error.message.replace(/apikey[=:]\s*['"]?[\w-]+['"]?/gi, 'apikey=[REDACTED]')
        : error;
      console.error(`[OrchestrateClient] ${message}`, sanitizedError);
    }
  },
};

// Agent environment type (different from OrchestrateEnvironment)
interface AgentEnvironment {
  id: string;
  name: string;
  current_version?: string;
}

/**
 * Error class for Orchestrate API errors
 */
export class OrchestrateApiError extends Error {
  public statusCode: number;
  public details?: unknown;

  constructor(message: string, statusCode: number, details?: unknown) {
    super(message);
    this.name = "OrchestrateApiError";
    this.statusCode = statusCode;
    this.details = details;
  }
}

/**
 * Auth type enum based on instance URL pattern
 */
enum AuthType {
  MCSP = "mcsp",
  IBM_IAM = "ibm_iam",
  CPD = "cpd",
}

/**
 * Default auth URLs for different auth types
 * MCSP V1: https://iam.platform.saas.ibm.com/siusermgr/api/1.0/apikeys/token
 * MCSP V2: https://account-iam.platform.saas.ibm.com/api/2.0/apikeys/token (requires scope)
 */
const AUTH_URLS: Record<AuthType, string | undefined> = {
  [AuthType.MCSP]: "https://iam.platform.saas.ibm.com/siusermgr/api/1.0/apikeys/token",
  [AuthType.IBM_IAM]: "https://iam.cloud.ibm.com/identity/token",
  [AuthType.CPD]: undefined, // CPD uses instance-specific auth URL
};

/**
 * Infer auth type from instance URL
 */
function inferAuthType(instanceUrl: string): AuthType {
  if (instanceUrl.includes(".cloud.ibm.com")) {
    return AuthType.IBM_IAM;
  }
  if (instanceUrl.includes(".ibm.com")) {
    return AuthType.MCSP;
  }
  if (instanceUrl.includes("https://cpd")) {
    return AuthType.CPD;
  }
  // Default to MCSP for most SaaS instances
  return AuthType.MCSP;
}

/**
 * Token response from IAM/MCSP
 * Note: MCSP returns 'token', while IAM returns 'access_token'
 */
interface TokenResponse {
  access_token?: string;
  token?: string;  // MCSP uses 'token' instead of 'access_token'
  token_type: string;
  expires_in: number;
  expiration?: number;
  scope?: string;
}

/**
 * Local Developer Edition default credentials
 * These are the built-in credentials for the local wxo server
 */
const LOCAL_DEFAULT_USER = {
  username: "wxo.archer@ibm.com",
  password: "watsonx"
};
const LOCAL_DEFAULT_TENANT_NAME = "wxo-dev";

/**
 * Orchestrate API Client
 */
export class OrchestrateClient {
  private apiEndpoint: string;
  private apiKey: string;
  private authorizationUrl?: string;
  private authType: AuthType;
  private accessToken?: string;
  private tokenExpiry?: Date;
  private isLocalEnvironment: boolean;
  private localTenantId?: string;

  constructor(instance: OrchestrateInstance) {
    this.apiEndpoint = instance.apiEndpoint.replace(/\/$/, "");
    this.apiKey = instance.apiKey;
    this.authorizationUrl = instance.authorizationUrl;
    this.authType = inferAuthType(this.apiEndpoint);
    // Check if this is a local environment
    this.isLocalEnvironment = instance.deploymentType === 'local' || 
      this.apiEndpoint.includes('localhost') ||
      this.apiEndpoint.includes('127.0.0.1');
  }

  /**
   * Exchange API key for access token via IAM/MCSP
   * For local environments, uses the built-in local auth flow
   */
  private async exchangeToken(): Promise<string> {
    // Check if we have a valid cached token
    if (this.accessToken && this.tokenExpiry && this.tokenExpiry > new Date()) {
      return this.accessToken;
    }

    // Local environments use the local auth flow
    if (this.isLocalEnvironment) {
      return this.exchangeLocalToken();
    }

    // Determine auth URL
    const authUrl = this.authorizationUrl || AUTH_URLS[this.authType];
    
    if (!authUrl) {
      // For CPD or unknown auth types, try using API key directly
      secureLog.warn(`No auth URL for auth type ${this.authType}, using API key directly`);
      return this.apiKey;
    }

    secureLog.info(`Exchanging token via ${this.authType}`);

    try {
      let response: Response;
      
      if (this.authType === AuthType.IBM_IAM) {
        // IBM Cloud IAM token exchange
        response = await fetch(authUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/x-www-form-urlencoded",
            Accept: "application/json",
          },
          body: new URLSearchParams({
            grant_type: "urn:ibm:params:oauth:grant-type:apikey",
            apikey: this.apiKey,
          }).toString(),
        });
      } else {
        // MCSP token exchange - uses JSON body with apikey field
        response = await fetch(authUrl, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            apikey: this.apiKey,
          }),
        });
      }

      const responseText = await response.text();
      secureLog.info(`Token exchange response status: ${response.status}`);

      if (!response.ok) {
        secureLog.error(`Token exchange failed with status ${response.status}`);
        throw new OrchestrateApiError(
          `Token exchange failed: ${responseText}`,
          response.status,
        );
      }

      let tokenData: TokenResponse;
      try {
        tokenData = JSON.parse(responseText);
      } catch (parseError) {
        secureLog.error(`Failed to parse token response`);
        throw new OrchestrateApiError(
          `Invalid token response format`,
          500,
        );
      }
      
      // Handle both 'access_token' (IAM) and 'token' (MCSP) response formats
      const accessToken = tokenData.access_token || tokenData.token;
      
      if (!accessToken) {
        secureLog.error(`No access_token or token in response`);
        throw new OrchestrateApiError(
          `Token exchange did not return access_token`,
          500,
        );
      }
      
      this.accessToken = accessToken;
      
      // Calculate token expiry (subtract 60 seconds for safety margin)
      const expiresIn = tokenData.expires_in || 3600;
      this.tokenExpiry = new Date(Date.now() + (expiresIn - 60) * 1000);
      
      secureLog.info(`Token exchanged successfully, expires in ${expiresIn}s`);
      return this.accessToken;
    } catch (error) {
      if (error instanceof OrchestrateApiError) {
        throw error;
      }
      secureLog.error(`Token exchange error`, error);
      throw new OrchestrateApiError(
        `Token exchange failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        0,
      );
    }
  }

  /**
   * Exchange token for local Developer Edition
   * Uses built-in credentials to get a tenant-scoped token
   */
  private async exchangeLocalToken(): Promise<string> {
    secureLog.info('Local environment - using local auth flow');
    
    try {
      // Step 1: Get a global user token
      const authUrl = `${this.apiEndpoint}/api/v1/auth/token`;
      const userTokenResponse = await fetch(authUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          username: LOCAL_DEFAULT_USER.username,
          password: LOCAL_DEFAULT_USER.password,
        }).toString(),
      });

      if (!userTokenResponse.ok) {
        throw new OrchestrateApiError(
          `Local auth failed: ${userTokenResponse.statusText}`,
          userTokenResponse.status,
        );
      }

      const userTokenData = await userTokenResponse.json();
      const globalToken = userTokenData.access_token;
      
      if (!globalToken) {
        throw new OrchestrateApiError('No access_token in local auth response', 500);
      }

      // Step 2: Get tenant ID (if not cached)
      if (!this.localTenantId) {
        const tenantsUrl = `${this.apiEndpoint}/api/v1/tenants`;
        const tenantsResponse = await fetch(tenantsUrl, {
          headers: {
            "Authorization": `Bearer ${globalToken}`,
            "Content-Type": "application/json",
          },
        });

        if (!tenantsResponse.ok) {
          throw new OrchestrateApiError(
            `Failed to get tenants: ${tenantsResponse.statusText}`,
            tenantsResponse.status,
          );
        }

        const tenants = await tenantsResponse.json();
        const defaultTenant = tenants.find((t: { name: string }) => t.name === LOCAL_DEFAULT_TENANT_NAME);
        
        if (!defaultTenant) {
          secureLog.warn(`Default tenant '${LOCAL_DEFAULT_TENANT_NAME}' not found, using first tenant`);
          this.localTenantId = tenants[0]?.id;
        } else {
          this.localTenantId = defaultTenant.id;
        }

        if (!this.localTenantId) {
          throw new OrchestrateApiError('No tenant found for local environment', 404);
        }
        
        secureLog.info(`Using local tenant: ${this.localTenantId}`);
      }

      // Step 3: Get tenant-scoped token
      const tenantAuthUrl = `${this.apiEndpoint}/api/v1/auth/token?tenant_id=${this.localTenantId}`;
      const tenantTokenResponse = await fetch(tenantAuthUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          username: LOCAL_DEFAULT_USER.username,
          password: LOCAL_DEFAULT_USER.password,
        }).toString(),
      });

      if (!tenantTokenResponse.ok) {
        throw new OrchestrateApiError(
          `Local tenant auth failed: ${tenantTokenResponse.statusText}`,
          tenantTokenResponse.status,
        );
      }

      const tenantTokenData = await tenantTokenResponse.json();
      this.accessToken = tenantTokenData.access_token;
      
      if (!this.accessToken) {
        throw new OrchestrateApiError('No access_token in local tenant auth response', 500);
      }

      // Local tokens don't have expiry, but we'll set a reasonable cache time (1 hour)
      this.tokenExpiry = new Date(Date.now() + 3600 * 1000);
      
      secureLog.info('Local token exchange successful');
      return this.accessToken;
    } catch (error) {
      if (error instanceof OrchestrateApiError) {
        throw error;
      }
      secureLog.error('Local token exchange error', error);
      throw new OrchestrateApiError(
        `Local auth failed: ${error instanceof Error ? error.message : "Unknown error"}`,
        0,
      );
    }
  }

  /**
   * Get authorization headers with proper token
   * Both local and remote environments need authorization
   */
  private async getHeaders(): Promise<HeadersInit> {
    const headers: HeadersInit = {
      "Content-Type": "application/json",
      Accept: "application/json",
    };

    // Both local and remote environments need authorization
    const token = await this.exchangeToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Make an API request
   */
  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
    version: string = API_VERSION,
  ): Promise<T> {
    // URL format differs between local and remote environments:
    // Local: {base_url}/api/{version}{path} (e.g., http://localhost:4321/api/v1/orchestrate/agents)
    // Remote: {base_url}/{version}{path} (e.g., https://api.cio.watson-orchestrate.ibm.com/instances/xxx/v1/orchestrate/agents)
    const apiPrefix = this.isLocalEnvironment ? '/api' : '';
    const url = `${this.apiEndpoint}${apiPrefix}/${version}${path}`;
    secureLog.info(`${method} ${url}`);
    const headers = await this.getHeaders();

    const options: RequestInit = {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    };

    try {
      const response = await fetch(url, options);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new OrchestrateApiError(
          errorData.message || errorData.error || `HTTP ${response.status}`,
          response.status,
          errorData.detail,
        );
      }

      // Handle empty responses
      const text = await response.text();
      if (!text) {
        return {} as T;
      }

      return JSON.parse(text) as T;
    } catch (error) {
      if (error instanceof OrchestrateApiError) {
        throw error;
      }
      throw new OrchestrateApiError(
        error instanceof Error ? error.message : "Unknown error",
        0,
      );
    }
  }

  // ===========================================================================
  // Public Authenticated Request
  // ===========================================================================

  /**
   * Make an authenticated API request to an arbitrary path.
   * Uses the same auth flow (IAM / MCSP / local) as all other client methods.
   * Useful for endpoints not yet wrapped in dedicated methods (e.g., flow instances).
   */
  async authenticatedRequest<T = unknown>(
    method: string,
    path: string,
    body?: unknown,
    version: string = API_VERSION,
  ): Promise<T> {
    return this.request<T>(method, path, body, version);
  }

  // ===========================================================================
  // Connection Test
  // ===========================================================================

  /**
   * Test connection to the Orchestrate instance
   */
  async testConnection(): Promise<ApiResponse<{ connected: boolean }>> {
    try {
      // Try to list agents as a connection test
      await this.listAgents({ limit: 1 });
      return {
        success: true,
        data: { connected: true },
        message: "Successfully connected to Orchestrate instance",
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : "Connection failed",
        data: { connected: false },
      };
    }
  }

  // ===========================================================================
  // Agents API
  // ===========================================================================

  /**
   * List all registered agents
   * GET /v1/orchestrate/agents?include_hidden=true
   */
  async listAgents(options?: {
    query?: string;
    limit?: number;
    offset?: number;
    sort?: "recent" | "asc" | "desc";
    includeHidden?: boolean;
    showBundled?: boolean;
    ids?: string[];
    names?: string[];
  }): Promise<Agent[]> {
    const params = new URLSearchParams();
    // Always include hidden agents like the ADK does
    params.append("include_hidden", "true");

    if (options?.query) params.append("query", options.query);
    if (options?.limit) params.append("limit", options.limit.toString());
    if (options?.offset) params.append("offset", options.offset.toString());
    if (options?.sort) params.append("sort", options.sort);
    if (options?.includeHidden !== undefined)
      params.append("include_hidden", options.includeHidden.toString());
    if (options?.showBundled !== undefined)
      params.append("show_bundled", options.showBundled.toString());
    if (options?.ids) options.ids.forEach((id) => params.append("ids", id));
    if (options?.names)
      options.names.forEach((name) => params.append("names", name));

    const queryString = params.toString();
    const path = `/orchestrate/agents${queryString ? `?${queryString}` : ""}`;

    return this.request<Agent[]>("GET", path, undefined, API_VERSION_V1);
  }

  /**
   * Get a specific agent by ID
   * GET /v1/orchestrate/agents/{id}
   */
  async getAgent(id: string): Promise<Agent> {
    return this.request<Agent>("GET", `/orchestrate/agents/${id}`, undefined, API_VERSION_V1);
  }

  /**
   * Create/import an agent
   * POST /v1/orchestrate/agents
   */
  async createAgent(agent: {
    name: string;
    kind?: string;
    spec_version?: string;
    description?: string;
    instructions?: string;
    llm?: string;
    style?: string;
    tools?: string[];
    collaborators?: string[];
    grounding?: unknown;
  }): Promise<Agent> {
    return this.request<Agent>("POST", "/orchestrate/agents", agent, API_VERSION_V1);
  }

  /**
   * Update an existing agent
   * PATCH /v1/orchestrate/agents/{id}
   */
  async updateAgent(id: string, agent: Partial<Agent>): Promise<Agent> {
    return this.request<Agent>("PATCH", `/orchestrate/agents/${id}`, agent, API_VERSION_V1);
  }

  /**
   * Delete an agent
   * DELETE /v1/orchestrate/agents/{id}
   */
  async deleteAgent(id: string): Promise<void> {
    await this.request<void>("DELETE", `/orchestrate/agents/${id}`, undefined, API_VERSION_V1);
  }

  /**
   * List all environments of an agent
   * GET /v1/orchestrate/agents/{agent_id}/environment
   */
  async listAgentEnvironments(
    agentId: string,
  ): Promise<AgentEnvironment[]> {
    return this.request<AgentEnvironment[]>(
      "GET",
      `/orchestrate/agents/${agentId}/environment`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Deploy an agent from draft to live environment
   * POST /v1/orchestrate/agents/{id}/releases
   * 
   * Note: This only works on SaaS/CPD instances, not Developer Edition
   */
  async deployAgent(agentId: string, comments?: string): Promise<{ success: boolean; message: string }> {
    // First, get the live environment ID for the agent
    const environments = await this.listAgentEnvironments(agentId);
    const liveEnv = environments.find(e => e.name === 'live');
    
    if (!liveEnv) {
      throw new OrchestrateApiError(
        'No live environment found for this agent. Deploy is only available on SaaS/CPD instances.',
        400
      );
    }

    // Deploy the agent to live
    await this.request<unknown>(
      "POST",
      `/orchestrate/agents/${agentId}/releases`,
      { 
        environment_id: liveEnv.id,
        comments: comments || 'Deployed via ADK Studio'
      },
      API_VERSION_V1
    );

    // Poll for deployment status
    const success = await this.pollDeploymentStatus(agentId, liveEnv.id, 'deploy');
    
    return {
      success,
      message: success ? 'Agent deployed successfully to live environment' : 'Deployment may still be in progress'
    };
  }

  /**
   * Undeploy an agent from live back to draft
   * POST /v1/orchestrate/agents/{id}/releases/{version}/undeploy
   * 
   * Note: This only works on SaaS/CPD instances, not Developer Edition
   */
  async undeployAgent(agentId: string): Promise<{ success: boolean; message: string }> {
    // First, get the environments to find the current live version
    const environments = await this.listAgentEnvironments(agentId);
    const liveEnv = environments.find(e => e.name === 'live');
    const draftEnv = environments.find(e => e.name === 'draft');
    
    if (!liveEnv) {
      throw new OrchestrateApiError(
        'No live environment found for this agent. Undeploy is only available on SaaS/CPD instances.',
        400
      );
    }

    // Check if there's a current version deployed
    const currentVersion = (liveEnv as { current_version?: string }).current_version;
    if (!currentVersion) {
      throw new OrchestrateApiError(
        'Agent is not currently deployed to live environment.',
        400
      );
    }

    // Undeploy the agent
    await this.request<unknown>(
      "POST",
      `/orchestrate/agents/${agentId}/releases/${currentVersion}/undeploy`,
      {},
      API_VERSION_V1
    );

    // Poll for undeployment status
    const success = await this.pollDeploymentStatus(agentId, draftEnv?.id || liveEnv.id, 'undeploy');
    
    return {
      success,
      message: success ? 'Agent undeployed successfully from live environment' : 'Undeployment may still be in progress'
    };
  }

  /**
   * Get deployment status for an agent
   * GET /v1/orchestrate/agents/{id}/releases/status
   */
  async getAgentDeploymentStatus(agentId: string, environmentId?: string): Promise<{
    deployment_status: 'success' | 'failed' | 'in_progress' | 'none';
    current_version?: string;
    environments?: AgentEnvironment[];
  }> {
    try {
      // First get environments to understand the state
      const environments = await this.listAgentEnvironments(agentId);
      const liveEnv = environments.find(e => e.name === 'live');
      const targetEnvId = environmentId || liveEnv?.id;
      
      if (targetEnvId) {
        const status = await this.request<{ deployment_status: string; current_version?: string }>(
          "GET",
          `/orchestrate/agents/${agentId}/releases/status?environment_id=${targetEnvId}`,
          undefined,
          API_VERSION_V1
        );
        
        return {
          deployment_status: status.deployment_status as 'success' | 'failed' | 'in_progress' | 'none',
          current_version: status.current_version,
          environments,
        };
      }
      
      // If no live environment, check if it's Developer Edition
      return {
        deployment_status: 'none',
        environments,
      };
    } catch (error) {
      // If the status endpoint fails, return none status
      return {
        deployment_status: 'none',
      };
    }
  }

  /**
   * Poll deployment status until complete or timeout
   */
  private async pollDeploymentStatus(
    agentId: string, 
    environmentId: string, 
    mode: 'deploy' | 'undeploy',
    maxRetries: number = 30,
    delayMs: number = 2000
  ): Promise<boolean> {
    const expectedStatus = mode === 'deploy' ? 'success' : 'none';
    
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await this.request<{ deployment_status: string }>(
          "GET",
          `/orchestrate/agents/${agentId}/releases/status?environment_id=${environmentId}`,
          undefined,
          API_VERSION_V1
        );

        const status = response.deployment_status;

        if (status === expectedStatus) {
          return true;
        } else if (status === 'failed') {
          return false;
        }

        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, delayMs));
      } catch {
        // Continue polling on error
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // Timeout - return current state
    return false;
  }

  /**
   * Get tools associated with an agent
   * GET /v2/orchestrate/agents/{id}/tools-by-version
   */
  async getAgentTools(agentId: string, versionLabel?: number): Promise<Tool[]> {
    const params = new URLSearchParams();
    if (versionLabel) params.append("version_label", versionLabel.toString());

    const queryString = params.toString();
    const path = `/orchestrate/agents/${agentId}/tools-by-version${queryString ? `?${queryString}` : ""}`;

    return this.request<Tool[]>("GET", path);
  }

  /**
   * Get connections from all tools associated with an agent
   * GET /v1/orchestrate/agents/{agent_id}/connections
   */
  async getAgentConnections(agentId: string): Promise<Connection[]> {
    return this.request<Connection[]>(
      "GET",
      `/orchestrate/agents/${agentId}/connections`,
      undefined,
      API_VERSION_V1,
    );
  }

  // ===========================================================================
  // Toolkits API
  // ===========================================================================

  /**
   * List all toolkits
   * GET /v1/orchestrate/toolkits
   */
  async listToolkits(): Promise<Toolkit[]> {
    return this.request<Toolkit[]>(
      "GET",
      "/orchestrate/toolkits",
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Get a specific toolkit by ID
   * GET /v1/orchestrate/toolkits/{id}
   */
  async getToolkit(id: string): Promise<Toolkit> {
    return this.request<Toolkit>(
      "GET",
      `/orchestrate/toolkits/${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Create a new toolkit
   * POST /v1/orchestrate/toolkits
   */
  async createToolkit(toolkit: {
    name: string;
    description?: string;
    mcp?: {
      source: "files" | "url";
      serverUrl?: string;
      transport?: string;
      command?: string;
      args?: string[];
      env?: Record<string, string>;
      tools?: string[];
      connections?: Record<string, string>;
    };
  }): Promise<Toolkit> {
    return this.request<Toolkit>("POST", "/orchestrate/toolkits", toolkit, API_VERSION_V1);
  }

  /**
   * Delete a toolkit
   * DELETE /v1/orchestrate/toolkits/{id}
   */
  async deleteToolkit(id: string): Promise<void> {
    await this.request<void>(
      "DELETE",
      `/orchestrate/toolkits/${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * List tools from MCP server without importing
   * POST /v1/orchestrate/toolkits/prepare/list-tools
   */
  async listToolsFromMcpServer(config: string): Promise<{ tools: Tool[] }> {
    return this.request<{ tools: Tool[] }>(
      "POST",
      "/orchestrate/toolkits/prepare/list-tools",
      { list_toolkit_obj: config },
      API_VERSION_V1,
    );
  }

  // ===========================================================================
  // Tools API
  // ===========================================================================

  /**
   * List all tools
   * GET /v1/orchestrate/tools
   */
  async listTools(): Promise<Tool[]> {
    return this.request<Tool[]>("GET", "/orchestrate/tools", undefined, API_VERSION_V1);
  }

  /**
   * Get a specific tool by ID
   * GET /v1/orchestrate/tools/{id}
   */
  async getTool(id: string): Promise<Tool> {
    return this.request<Tool>("GET", `/orchestrate/tools/${id}`, undefined, API_VERSION_V1);
  }

  /**
   * Create/import a Python tool
   * POST /v1/orchestrate/tools
   */
  async createPythonTool(tool: {
    file_content: string;
    file_name: string;
    requirements?: string;
    app_id?: string;
  }): Promise<Tool> {
    // Python tools are imported via a multipart form or via the tools endpoint
    // The ADK uses a different approach - it uploads the file content as base64
    const payload = {
      kind: 'python',
      name: tool.file_name.replace('.py', ''),
      source: {
        type: 'inline',
        content: tool.file_content,
      },
      requirements: tool.requirements,
      app_id: tool.app_id,
    };
    return this.request<Tool>("POST", "/orchestrate/tools", payload, API_VERSION_V1);
  }

  /**
   * Create/import an OpenAPI tool
   * POST /v1/orchestrate/tools
   */
  async createOpenAPITool(tool: {
    spec: Record<string, unknown>;
    name: string;
    app_id?: string;
  }): Promise<Tool> {
    const payload = {
      kind: 'openapi',
      name: tool.name,
      source: {
        type: 'inline',
        content: tool.spec,
      },
      app_id: tool.app_id,
    };
    return this.request<Tool>("POST", "/orchestrate/tools", payload, API_VERSION_V1);
  }

  /**
   * Delete a tool
   * DELETE /v1/orchestrate/tools/{id}
   */
  async deleteTool(id: string): Promise<void> {
    await this.request<void>("DELETE", `/orchestrate/tools/${id}`, undefined, API_VERSION_V1);
  }

  // ===========================================================================
  // Connections API
  // ===========================================================================

  /**
   * List all connections
   * GET /v1/orchestrate/connections/applications?include_details=true
   */
  async listConnections(): Promise<Connection[]> {
    const response = await this.request<{ applications: Connection[] }>(
      "GET",
      "/orchestrate/connections/applications?include_details=true",
      undefined,
      API_VERSION_V1,
    );
    return response.applications || [];
  }

  /**
   * Get a specific connection by ID
   * GET /v1/orchestrate/connections/applications?app_id={id}
   */
  async getConnection(id: string): Promise<Connection> {
    return this.request<Connection>(
      "GET",
      `/orchestrate/connections/applications?app_id=${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Create/add a new connection
   * POST /v1/orchestrate/connections/applications
   */
  async createConnection(connection: Partial<Connection>): Promise<Connection> {
    return this.request<Connection>(
      "POST",
      "/orchestrate/connections/applications",
      connection,
      API_VERSION_V1,
    );
  }

  /**
   * Delete a connection
   * DELETE /v1/orchestrate/connections/applications/{id}
   */
  async deleteConnection(id: string): Promise<void> {
    await this.request<void>(
      "DELETE",
      `/orchestrate/connections/applications/${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Configure a connection for a specific environment
   * POST /v1/orchestrate/connections/applications/{app_id}/configurations
   */
  async configureConnection(
    appId: string,
    environment: string,
    config: {
      app_id?: string;
      environment?: string;
      type?: string;
      kind?: string;
      server_url?: string;
      sso?: boolean;
    }
  ): Promise<void> {
    const payload = {
      ...config,
      app_id: appId,
      environment,
    };
    await this.request<void>(
      "POST",
      `/orchestrate/connections/applications/${appId}/configurations`,
      payload,
      API_VERSION_V1,
    );
  }

  /**
   * Set credentials for a connection
   * POST /v1/orchestrate/connections/applications/{app_id}/configs/{env}/credentials
   */
  async setConnectionCredentials(
    appId: string,
    environment: string,
    credentials: Record<string, unknown>
  ): Promise<void> {
    await this.request<void>(
      "POST",
      `/orchestrate/connections/applications/${appId}/configs/${environment}/credentials`,
      { app_credentials: credentials },
      API_VERSION_V1,
    );
  }

  // ===========================================================================
  // Knowledge Bases API
  // ===========================================================================

  /**
   * List all knowledge bases
   * GET /v1/orchestrate/knowledge-bases
   */
  async listKnowledgeBases(): Promise<KnowledgeBase[]> {
    return this.request<KnowledgeBase[]>(
      "GET",
      "/orchestrate/knowledge-bases",
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Get a specific knowledge base by ID
   * GET /v1/orchestrate/knowledge-bases/{id}
   */
  async getKnowledgeBase(id: string): Promise<KnowledgeBase> {
    return this.request<KnowledgeBase>(
      "GET",
      `/orchestrate/knowledge-bases/${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Delete a knowledge base by ID
   * DELETE /v1/orchestrate/knowledge-bases/{id}
   */
  async deleteKnowledgeBase(id: string): Promise<void> {
    return this.request<void>(
      "DELETE",
      `/orchestrate/knowledge-bases/${id}`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * List all models (including watsonx.ai, custom, and groq models)
   * GET /v1/orchestrate/models/list
   */
  async listModels(): Promise<ModelListResponse> {
    return this.request<ModelListResponse>(
      "GET",
      "/orchestrate/models/list",
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * List embeddings models
   * GET /v1/models/list/embeddings (no /orchestrate/ prefix based on docs)
   */
  async listEmbeddingsModels(): Promise<ModelListResponse> {
    return this.request<ModelListResponse>(
      "GET",
      "/models/list/embeddings",
      undefined,
      API_VERSION_V1,
    );
  }

  // ===========================================================================
  // Chat/Runs API
  // ===========================================================================

  /**
   * Create a new run to chat with an agent
   * POST /v1/orchestrate/runs
   */
  async createRun(
    agentId: string, 
    message: string, 
    threadId?: string
  ): Promise<{ run_id: string; thread_id: string }> {
    const payload: {
      message: { role: string; content: string };
      agent_id: string;
      thread_id?: string;
    } = {
      message: {
        role: "user",
        content: message
      },
      agent_id: agentId,
    };

    if (threadId) {
      payload.thread_id = threadId;
    }

    return this.request<{ run_id: string; thread_id: string }>(
      "POST",
      "/orchestrate/runs",
      payload,
      API_VERSION_V1,
    );
  }

  /**
   * Get run status and events
   * GET /v1/orchestrate/runs/{run_id}/events
   */
  async getRunEvents(runId: string): Promise<{
    run_id: string;
    status: string;
    events: Array<{
      type: string;
      data?: unknown;
    }>;
  }> {
    return this.request<{
      run_id: string;
      status: string;
      events: Array<{ type: string; data?: unknown }>;
    }>(
      "GET",
      `/orchestrate/runs/${runId}/events`,
      undefined,
      API_VERSION_V1,
    );
  }

  /**
   * Wait for a run to complete
   * Polls the run events endpoint until the run is complete or times out
   */
  async waitForRunCompletion(
    runId: string,
    maxRetries: number = 60,
    delayMs: number = 1000
  ): Promise<{ status: string; events: Array<{ type: string; data?: unknown }> }> {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        const response = await this.getRunEvents(runId);
        
        // Check if the run is complete
        if (response.status === 'completed' || response.status === 'failed' || response.status === 'cancelled') {
          return {
            status: response.status,
            events: response.events,
          };
        }

        // Wait before next poll
        await new Promise(resolve => setTimeout(resolve, delayMs));
      } catch (error) {
        // On error, wait and retry
        await new Promise(resolve => setTimeout(resolve, delayMs));
      }
    }

    // Timeout - return current state
    return {
      status: 'timeout',
      events: [],
    };
  }

  /**
   * Get messages from a thread
   * GET /v1/threads/{thread_id}/messages
   */
  async getThreadMessages(threadId: string): Promise<Array<{
    role: 'user' | 'assistant';
    content: string;
  }>> {
    const response = await this.request<{
      messages: Array<{
        role: 'user' | 'assistant';
        content: string | Array<{ type: string; text?: { value: string } }>;
      }>;
    }>(
      "GET",
      `/threads/${threadId}/messages`,
      undefined,
      API_VERSION_V1,
    );

    // Normalize message content (can be string or array of content parts)
    return (response.messages || []).map(msg => ({
      role: msg.role,
      content: typeof msg.content === 'string' 
        ? msg.content 
        : msg.content.map(c => c.text?.value || '').join(''),
    }));
  }

  /**
   * Chat with an agent using the chat completions API
   * POST /v1/orchestrate/{agent_id}/chat/completions
   * 
   * This is the preferred method for chatting with agents.
   * It supports conversation continuity via thread IDs.
   */
  async chatWithAgent(
    agentId: string,
    message: string,
    options?: {
      threadId?: string;
      stream?: boolean;
      additionalParameters?: Record<string, unknown>;
      context?: Record<string, unknown>;
    }
  ): Promise<{
    id: string;
    model: string;
    threadId: string;
    response: string;
    choices: Array<{
      message?: { role: string; content: string };
      delta?: { content: string };
    }>;
  }> {
    const { threadId, stream = false, additionalParameters, context } = options || {};

    // Build request body per OpenAPI spec
    const requestBody: {
      messages: Array<{ role: string; content: string }>;
      stream: boolean;
      additional_parameters?: Record<string, unknown>;
      context?: Record<string, unknown>;
    } = {
      messages: [
        {
          role: 'user',
          content: message,
        }
      ],
      stream,
    };

    if (additionalParameters) {
      requestBody.additional_parameters = additionalParameters;
    }

    if (context) {
      requestBody.context = context;
    }

    // Make the request with custom headers for thread ID
    const apiPrefix = this.isLocalEnvironment ? '/api' : '';
    const url = `${this.apiEndpoint}${apiPrefix}/${API_VERSION_V1}/orchestrate/${agentId}/chat/completions`;
    
    const headers = await this.getHeaders();
    
    // Add thread ID header if provided
    if (threadId) {
      (headers as Record<string, string>)['X-IBM-THREAD-ID'] = threadId;
    }

    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new OrchestrateApiError(
        errorData.message || errorData.detail || `Chat failed: HTTP ${response.status}`,
        response.status,
        errorData.detail,
      );
    }

    const result = await response.json();

    // Extract the assistant's response from choices
    const assistantContent = result.choices?.[0]?.message?.content 
      || result.choices?.[0]?.delta?.content
      || '';

    return {
      id: result.id,
      model: result.model,
      threadId: result.thread_id,
      response: assistantContent,
      choices: result.choices || [],
    };
  }

  /**
   * Stream chat with an agent using the Runs API
   * POST /v1/orchestrate/runs/stream
   * 
   * This provides enhanced streaming capabilities including:
   * - Real-time token streaming
   * - Tool call visibility
   * - Reasoning steps
   * - Guardrails support
   */
  async streamChatWithAgent(
    agentId: string,
    message: string,
    options?: {
      threadId?: string;
      environmentId?: string;
      llmParams?: {
        temperature?: number;
        maxNewTokens?: number;
        topK?: number;
        topP?: number;
        decodingMethod?: 'greedy' | 'sample';
      };
      guardrails?: {
        hap?: { input?: { enabled: boolean; threshold?: number }; output?: { enabled: boolean; threshold?: number } };
        pii?: { input?: { enabled: boolean; threshold?: number }; output?: { enabled: boolean; threshold?: number } };
        socialBias?: { input?: { enabled: boolean; threshold?: number }; output?: { enabled: boolean; threshold?: number } };
      };
      contextVariables?: Record<string, unknown>;
      additionalParameters?: Record<string, unknown>;
    }
  ): Promise<{
    body: ReadableStream<Uint8Array> | null;
    threadId?: string;
  }> {
    const { 
      threadId, 
      environmentId, 
      llmParams, 
      guardrails, 
      contextVariables,
      additionalParameters 
    } = options || {};

    // Build request body per OpenAPI spec for /runs/stream
    const requestBody: Record<string, unknown> = {
      message: {
        role: 'user',
        content: [
          {
            response_type: 'text',
            text: message,
          }
        ],
      },
      agent_id: agentId,
    };

    // Add thread ID if continuing a conversation
    if (threadId) {
      requestBody.thread_id = threadId;
    }

    // Add environment ID if specified
    if (environmentId) {
      requestBody.environment_id = environmentId;
    }

    // Add LLM parameters if specified
    if (llmParams) {
      requestBody.llm_params = {
        temperature: llmParams.temperature,
        max_new_tokens: llmParams.maxNewTokens,
        top_k: llmParams.topK,
        top_p: llmParams.topP,
        decoding_method: llmParams.decodingMethod || 'greedy',
      };
    }

    // Add guardrails if specified
    if (guardrails) {
      requestBody.guardrails = {
        hap: guardrails.hap,
        pii: guardrails.pii,
        social_bias: guardrails.socialBias,
      };
    }

    // Add context variables if specified
    if (contextVariables) {
      requestBody.context_variables = contextVariables;
    }

    // Add additional parameters if specified
    if (additionalParameters) {
      requestBody.additional_parameters = additionalParameters;
    }

    // Make the streaming request
    const apiPrefix = this.isLocalEnvironment ? '/api' : '';
    const url = `${this.apiEndpoint}${apiPrefix}/${API_VERSION_V1}/orchestrate/runs/stream`;
    
    const headers = await this.getHeaders();
    
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new OrchestrateApiError(
        errorData.message || errorData.detail || `Streaming chat failed: HTTP ${response.status}`,
        response.status,
        errorData.detail,
      );
    }

    // Extract thread ID from response headers if available
    const responseThreadId = response.headers.get('X-IBM-THREAD-ID') || response.headers.get('x-ibm-thread-id');

    return {
      body: response.body,
      threadId: responseThreadId || undefined,
    };
  }
}

/**
 * Create an Orchestrate client from an instance
 */
export function createOrchestrateClient(
  instance: OrchestrateInstance,
): OrchestrateClient {
  return new OrchestrateClient(instance);
}
