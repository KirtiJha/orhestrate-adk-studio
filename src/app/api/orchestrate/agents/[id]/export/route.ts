/**
 * API Route: Agent Export
 * GET /api/orchestrate/agents/[id]/export
 * 
 * Returns agent data formatted as YAML for download
 */

import { NextRequest, NextResponse } from 'next/server';
import { OrchestrateClient, OrchestrateApiError } from '@/lib/orchestrate';
import type { OrchestrateInstance } from '@/types/orchestrate';

function createInstance(request: NextRequest): OrchestrateInstance | { error: string } | null {
  const apiEndpoint = request.headers.get('x-orchestrate-endpoint');
  const apiKey = request.headers.get('x-orchestrate-apikey');
  const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

  if (!apiEndpoint) {
    return { error: 'API endpoint is required' };
  }

  // Check if this is a local environment
  const isLocalEnv = deploymentType === 'local' || apiEndpoint.includes('localhost');

  // Only require API key for non-local environments
  if (!isLocalEnv && !apiKey) {
    return { error: 'API key is required for cloud/cpd environments' };
  }

  return {
    id: 'current',
    name: 'Current Instance',
    apiEndpoint,
    apiKey: apiKey || '',
    deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
    createdAt: new Date().toISOString(),
  };
}

/**
 * Normalize agent kind - CIO/cloud API may return 'agent' as a resource type,
 * but the CLI and YAML spec expect 'native' or 'external'
 */
function normalizeAgentKind(kind: unknown): string {
  const validKinds = ['native', 'external'];
  if (typeof kind === 'string' && validKinds.includes(kind)) {
    return kind;
  }
  return 'native';
}

/**
 * Convert agent data to YAML format
 */
function agentToYaml(agent: Record<string, unknown>): string {
  // Extract relevant fields for export, excluding internal/runtime fields
  const exportFields: Record<string, unknown> = {
    spec_version: 'v1',
    kind: normalizeAgentKind(agent.kind),
    name: agent.name,
    display_name: agent.displayName || agent.display_name,
    description: agent.description,
  };

  // Add LLM configuration
  if (agent.llm || agent.model) {
    exportFields.llm = agent.llm || { model: agent.model };
  }

  // Add instructions/system_prompt
  if (agent.instructions || agent.system_prompt || agent.systemPrompt) {
    exportFields.instructions = agent.instructions || agent.system_prompt || agent.systemPrompt;
  }

  // Add welcome content
  if (agent.welcome || agent.welcomeContent || agent.welcome_content) {
    exportFields.welcome = agent.welcome || agent.welcomeContent || agent.welcome_content;
  }

  // Add tools
  if (agent.tools && Array.isArray(agent.tools) && agent.tools.length > 0) {
    exportFields.tools = agent.tools;
  }

  // Add toolkits
  if (agent.toolkits && Array.isArray(agent.toolkits) && agent.toolkits.length > 0) {
    exportFields.toolkits = agent.toolkits;
  }

  // Add knowledge bases
  if (agent.knowledge_bases || agent.knowledgeBases) {
    const kbs = agent.knowledge_bases || agent.knowledgeBases;
    if (Array.isArray(kbs) && kbs.length > 0) {
      exportFields.knowledge_bases = kbs;
    }
  }

  // Add collaborators
  if (agent.collaborators && Array.isArray(agent.collaborators) && agent.collaborators.length > 0) {
    exportFields.collaborators = agent.collaborators;
  }

  // Add settings
  const settings: Record<string, unknown> = {};
  if (agent.contextAccess !== undefined || agent.context_access !== undefined) {
    settings.context_access = agent.contextAccess ?? agent.context_access;
  }
  if (agent.hideReasoning !== undefined || agent.hide_reasoning !== undefined) {
    settings.hide_reasoning = agent.hideReasoning ?? agent.hide_reasoning;
  }
  if (agent.restrictions !== undefined) {
    settings.restrictions = agent.restrictions;
  }
  if (agent.hidden !== undefined) {
    settings.hidden = agent.hidden;
  }
  if (Object.keys(settings).length > 0) {
    exportFields.settings = settings;
  }

  // Add style if present
  if (agent.style) {
    exportFields.style = agent.style;
  }

  // Convert to YAML format (simple serializer)
  return objectToYaml(exportFields, 0);
}

/**
 * Simple YAML serializer
 */
function objectToYaml(obj: unknown, indent: number = 0): string {
  const spaces = '  '.repeat(indent);
  
  if (obj === null || obj === undefined) {
    return 'null';
  }
  
  if (typeof obj === 'string') {
    // Check if string needs quoting
    if (obj.includes('\n') || obj.includes(':') || obj.includes('#') || 
        obj.includes("'") || obj.includes('"') || obj.startsWith(' ') || 
        obj.endsWith(' ') || obj === '' || obj.includes('{{')) {
      // Use literal block style for multiline
      if (obj.includes('\n')) {
        const lines = obj.split('\n').map(line => spaces + '  ' + line).join('\n');
        return '|\n' + lines;
      }
      // Quote single-line strings that need it
      return `"${obj.replace(/"/g, '\\"')}"`;
    }
    return obj;
  }
  
  if (typeof obj === 'number' || typeof obj === 'boolean') {
    return String(obj);
  }
  
  if (Array.isArray(obj)) {
    if (obj.length === 0) return '[]';
    
    // Check if simple array of primitives
    const isSimple = obj.every(item => typeof item !== 'object' || item === null);
    if (isSimple) {
      return obj.map(item => {
        const value = objectToYaml(item, 0);
        return `\n${spaces}- ${value}`;
      }).join('');
    }
    
    return obj.map(item => {
      if (typeof item === 'object' && item !== null) {
        const content = objectToYaml(item, indent + 1);
        // Handle first line of object in array
        const lines = content.split('\n').filter(l => l.trim());
        if (lines.length > 0) {
          const firstLine = lines[0].trim();
          const rest = lines.slice(1).join('\n');
          return `\n${spaces}- ${firstLine}${rest ? '\n' + rest : ''}`;
        }
      }
      return `\n${spaces}- ${objectToYaml(item, 0)}`;
    }).join('');
  }
  
  if (typeof obj === 'object') {
    const entries = Object.entries(obj as Record<string, unknown>)
      .filter(([, value]) => value !== undefined && value !== null);
    
    if (entries.length === 0) return '{}';
    
    return entries.map(([key, value]) => {
      const yamlValue = objectToYaml(value, indent + 1);
      
      // Handle multiline values and nested objects
      if (typeof value === 'object' && value !== null) {
        if (Array.isArray(value) && value.length > 0) {
          return `${spaces}${key}:${yamlValue}`;
        }
        if (Object.keys(value).length > 0) {
          return `${spaces}${key}:\n${yamlValue}`;
        }
        return `${spaces}${key}: {}`;
      }
      
      if (yamlValue.startsWith('|')) {
        return `${spaces}${key}: ${yamlValue}`;
      }
      
      return `${spaces}${key}: ${yamlValue}`;
    }).join('\n');
  }
  
  return String(obj);
}

/**
 * GET /api/orchestrate/agents/[id]/export
 * Export agent as YAML
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const instance = createInstance(request);

    if (!instance || 'error' in instance) {
      return NextResponse.json(
        { success: false, error: instance && 'error' in instance ? instance.error : 'Instance credentials required' },
        { status: 401 }
      );
    }

    const client = new OrchestrateClient(instance);
    const agent = await client.getAgent(id);
    const agentData = agent as unknown as Record<string, unknown>;

    // Resolve tool UUIDs to names — CIO API returns tools as UUID arrays
    // but the CLI import expects tool names
    if (agentData.tools && Array.isArray(agentData.tools)) {
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const hasUuids = agentData.tools.some((t: unknown) => typeof t === 'string' && uuidPattern.test(t));
      
      if (hasUuids) {
        try {
          // Fetch agent's tools to get their names
          const agentTools = await client.getAgentTools(id);
          const toolNameMap = new Map(agentTools.map(t => [t.id, t.name]));
          
          agentData.tools = agentData.tools
            .map((t: unknown) => {
              if (typeof t === 'string' && uuidPattern.test(t)) {
                return toolNameMap.get(t) || t;
              }
              return t;
            })
            .filter((t: unknown) => {
              // Remove any remaining unresolved UUIDs
              return typeof t !== 'string' || !uuidPattern.test(t);
            });
          
          console.log(`[Agent Export] Resolved tool UUIDs to names: ${JSON.stringify(agentData.tools)}`);
        } catch (err) {
          console.warn(`[Agent Export] Could not resolve tool UUIDs, keeping as-is:`, err);
        }
      }
    }

    // Resolve collaborator UUIDs to names
    if (agentData.collaborators && Array.isArray(agentData.collaborators)) {
      const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const hasUuids = agentData.collaborators.some((c: unknown) => typeof c === 'string' && uuidPattern.test(c));
      
      if (hasUuids) {
        try {
          // Fetch all agents to resolve collaborator IDs
          const allAgents = await client.listAgents();
          const agentNameMap = new Map(allAgents.map(a => [a.id, a.name]));
          
          agentData.collaborators = agentData.collaborators
            .map((c: unknown) => {
              if (typeof c === 'string' && uuidPattern.test(c)) {
                return agentNameMap.get(c) || c;
              }
              return c;
            })
            .filter((c: unknown) => {
              return typeof c !== 'string' || !uuidPattern.test(c);
            });
          
          console.log(`[Agent Export] Resolved collaborator UUIDs to names: ${JSON.stringify(agentData.collaborators)}`);
        } catch (err) {
          console.warn(`[Agent Export] Could not resolve collaborator UUIDs, keeping as-is:`, err);
        }
      }
    }

    // Convert to YAML
    const yaml = agentToYaml(agentData);
    
    // Create filename from agent name
    const filename = `${(agent.name || 'agent').replace(/[^a-zA-Z0-9-_]/g, '_')}.yaml`;

    // Return as downloadable YAML file
    return new NextResponse(yaml, {
      headers: {
        'Content-Type': 'application/x-yaml',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    if (error instanceof OrchestrateApiError) {
      return NextResponse.json(
        { success: false, error: error.message, details: error.details },
        { status: error.statusCode || 500 }
      );
    }

    return NextResponse.json(
      { success: false, error: 'Failed to export agent' },
      { status: 500 }
    );
  }
}
