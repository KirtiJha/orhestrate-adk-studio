/**
 * API Route: Validate Import Dependencies
 * POST /api/repositories/validate
 * 
 * Validates selected components against the current Orchestrate environment
 * and returns import order with dependency information.
 * 
 * Import Order Priority:
 * 1. Connections (no dependencies)
 * 2. Tools (may depend on connections)
 * 3. Toolkits (may depend on connections, independent of agents)
 * 4. Agents (may depend on tools and toolkits)
 */

import { NextRequest, NextResponse } from 'next/server';
import type { 
  RepositoryComponent, 
  ImportValidationResult, 
  ImportOrderItem, 
  MissingDependency,
  ConflictItem 
} from '@/types/orchestrate';
import { OrchestrateClient } from '@/lib/orchestrate/client';
import { listComponentNamesCli } from '@/lib/orchestrate/cli';

interface ValidateRequest {
  components: RepositoryComponent[];
  repositoryPath: string;
}

// Import order priority (lower = imported first)
const TYPE_PRIORITY: Record<RepositoryComponent['type'], number> = {
  connection: 1,
  tool: 2,
  toolkit: 3,
  agent: 4,
};

export async function POST(request: NextRequest) {
  try {
    // Get Orchestrate credentials from headers
    const endpoint = request.headers.get('x-orchestrate-endpoint');
    const apiKey = request.headers.get('x-orchestrate-apikey');
    const deploymentType = request.headers.get('x-orchestrate-deployment') as 'cloud' | 'cpd' | 'local';

    // Local environments don't require API key
    const isLocalEnv = deploymentType === 'local' || endpoint?.includes('localhost');

    if (!endpoint) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'API endpoint required. Please configure an instance first.',
        },
        { status: 401 }
      );
    }

    if (!isLocalEnv && !apiKey) {
      return NextResponse.json(
        { 
          success: false, 
          error: 'API key required for remote environments.',
        },
        { status: 401 }
      );
    }

    const body: ValidateRequest = await request.json();
    const { components } = body;

    if (!components || components.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No components provided for validation' },
        { status: 400 }
      );
    }

    // Create Orchestrate client to fetch existing components
    const client = new OrchestrateClient({
      id: 'validate-session',
      name: 'Validate Session',
      apiEndpoint: endpoint,
      apiKey: apiKey || '',
      deploymentType: isLocalEnv ? 'local' : (deploymentType || 'cloud'),
      createdAt: new Date().toISOString(),
    });

    // Fetch existing components from environment
    let existingConnections: string[] = [];
    let existingTools: string[] = [];
    let existingToolkits: string[] = [];
    let existingAgents: string[] = [];

    try {
      console.log(`[Validate] Fetching existing components from ${isLocalEnv ? 'local' : 'remote'} environment: ${endpoint}`);
      
      if (isLocalEnv) {
        // Use CLI for local environments since REST API returns 404 for some endpoints
        console.log('[Validate] Using CLI to list components for local environment');
        
        const [tools, toolkits, connections, agents] = await Promise.all([
          listComponentNamesCli('tools'),
          listComponentNamesCli('toolkits'),
          listComponentNamesCli('connections'),
          listComponentNamesCli('agents'),
        ]);
        
        existingTools = tools;
        existingToolkits = toolkits;
        existingConnections = connections;
        existingAgents = agents;
      } else {
        // Use REST API for remote environments
        const [connections, tools, toolkits, agents] = await Promise.all([
          client.listConnections().catch((e) => { console.warn('[Validate] listConnections failed:', e.message); return []; }),
          client.listTools().catch((e) => { console.warn('[Validate] listTools failed:', e.message); return []; }),
          client.listToolkits().catch((e) => { console.warn('[Validate] listToolkits failed:', e.message); return []; }),
          client.listAgents().catch((e) => { console.warn('[Validate] listAgents failed:', e.message); return []; }),
        ]);

        existingConnections = connections.map(c => c.app_id || c.name);
        existingTools = tools.map(t => t.name);
        existingToolkits = toolkits.map(tk => tk.name);
        existingAgents = agents.map(a => a.name);
      }
      
      console.log(`[Validate] Found existing - connections: ${existingConnections.length}, tools: ${existingTools.length}, toolkits: ${existingToolkits.length}, agents: ${existingAgents.length}`);
      if (existingTools.length > 0) {
        console.log(`[Validate] Existing tools: ${existingTools.join(', ')}`);
      }
      if (existingAgents.length > 0) {
        console.log(`[Validate] Existing agents: ${existingAgents.join(', ')}`);
      }
    } catch (error) {
      console.warn('[Validate] Failed to fetch some existing components:', error);
    }

    // Create lookup sets
    const existingByType: Record<string, Set<string>> = {
      connection: new Set(existingConnections),
      tool: new Set(existingTools),
      toolkit: new Set(existingToolkits),
      agent: new Set(existingAgents),
    };

    // Create component name sets from selected components
    const selectedByType: Record<string, Set<string>> = {
      connection: new Set(components.filter(c => c.type === 'connection').map(c => c.name)),
      tool: new Set(components.filter(c => c.type === 'tool').map(c => c.name)),
      toolkit: new Set(components.filter(c => c.type === 'toolkit').map(c => c.name)),
      agent: new Set(components.filter(c => c.type === 'agent').map(c => c.name)),
    };

    // Analyze dependencies and build import order
    const importOrder: ImportOrderItem[] = [];
    const missingDependencies: MissingDependency[] = [];
    const conflicts: ConflictItem[] = [];
    const warnings: string[] = [];

    // Sort components by type priority
    const sortedComponents = [...components].sort(
      (a, b) => TYPE_PRIORITY[a.type] - TYPE_PRIORITY[b.type]
    );

    for (const component of sortedComponents) {
      const dependsOn: string[] = [];
      let status: ImportOrderItem['status'] = 'ready';
      let blockReason: string | undefined;

      // Check dependencies
      if (component.dependencies && component.dependencies.length > 0) {
        for (const dep of component.dependencies) {
          // Check if dependency exists in environment or is selected for import
          const existsInEnv = existingByType[dep.type]?.has(dep.name) || false;
          const isSelected = selectedByType[dep.type]?.has(dep.name) || false;

          // Update dependency status
          dep.existsInEnvironment = existsInEnv;

          if (dep.required && !existsInEnv && !isSelected) {
            // Required dependency is missing
            status = 'blocked';
            blockReason = `Missing required ${dep.type}: "${dep.name}"`;
            
            missingDependencies.push({
              componentName: component.name,
              componentType: component.type,
              dependencyName: dep.name,
              dependencyType: dep.type,
              suggestion: dep.existsInRepo 
                ? `Select "${dep.name}" from the repository to import it first`
                : `Create or import "${dep.name}" ${dep.type} before importing this ${component.type}`,
            });
          } else if (isSelected && !existsInEnv) {
            // Dependency is selected but not yet imported - track the dependency
            dependsOn.push(dep.name);
          }

          // Add warning for optional missing dependencies
          if (!dep.required && !existsInEnv && !isSelected) {
            warnings.push(
              `${component.type} "${component.name}" has optional ${dep.type} "${dep.name}" which is not available`
            );
          }
        }
      }

      // Check if component already exists in environment (conflict detection)
      const existsInEnv = existingByType[component.type]?.has(component.name) || false;
      
      if (existsInEnv) {
        conflicts.push({
          componentName: component.name,
          componentType: component.type,
        });
      }

      importOrder.push({
        component,
        order: TYPE_PRIORITY[component.type],
        dependsOn,
        status,
        blockReason,
        existsInEnvironment: existsInEnv,
      });
    }

    // Calculate if import can proceed
    const canImport = importOrder.every(item => item.status !== 'blocked');

    // Add overall warning if there are blocked items
    if (!canImport) {
      const blockedCount = importOrder.filter(i => i.status === 'blocked').length;
      warnings.unshift(
        `${blockedCount} component(s) have missing dependencies and cannot be imported`
      );
    }

    // Add warning for conflicts
    if (conflicts.length > 0) {
      warnings.push(
        `${conflicts.length} component(s) already exist in the environment`
      );
    }

    const result: ImportValidationResult = {
      canImport,
      importOrder,
      missingDependencies,
      conflicts,
      warnings,
    };

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('Error validating import:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: error instanceof Error ? error.message : 'Failed to validate import'
      },
      { status: 500 }
    );
  }
}
