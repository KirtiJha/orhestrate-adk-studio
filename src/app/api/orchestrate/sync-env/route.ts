import { NextResponse } from 'next/server';
import { readFile } from 'fs/promises';
import { existsSync } from 'fs';
import { homedir } from 'os';
import path from 'path';
import yaml from 'js-yaml';

// CLI config file paths
const CLI_CONFIG_PATH = path.join(homedir(), '.config', 'orchestrate', 'config.yaml');

interface CLIEnvironment {
  wxo_url: string;
  auth_type?: string;
  iam_url?: string;
  bypass_ssl?: boolean;
  verify?: string;
}

interface CLIConfig {
  context?: {
    active_environment?: string;
  };
  environments?: Record<string, CLIEnvironment>;
}

export interface SyncedEnvironment {
  name: string;
  url: string;
  type: 'local' | 'ibm_iam' | 'mcsp' | 'mcsp_v1' | 'mcsp_v2' | 'cpd';
  isActive: boolean;
  authType?: string;
  iamUrl?: string;
  bypassSsl?: boolean;
  verify?: string;
}

function inferEnvironmentType(url: string, authType?: string): SyncedEnvironment['type'] {
  if (authType) {
    const normalizedAuthType = authType.toLowerCase();
    if (normalizedAuthType.includes('mcsp_v2')) return 'mcsp_v2';
    if (normalizedAuthType.includes('mcsp_v1')) return 'mcsp_v1';
    if (normalizedAuthType.includes('mcsp')) return 'mcsp';
    if (normalizedAuthType.includes('cpd')) return 'cpd';
    if (normalizedAuthType.includes('ibm_iam') || normalizedAuthType.includes('iam')) return 'ibm_iam';
  }

  // Infer from URL
  if (url.includes('localhost') || url.includes('127.0.0.1') || url.includes('0.0.0.0')) {
    return 'local';
  }
  if (url.includes('watson-orchestrate.ibm.com') || url.includes('watson-orchestrate.cloud.ibm.com')) {
    return 'ibm_iam';
  }
  if (url.includes('cpd') || url.includes('cloud-pak')) {
    return 'cpd';
  }
  
  return 'ibm_iam'; // Default
}

export async function GET() {
  try {
    // Check if config file exists
    if (!existsSync(CLI_CONFIG_PATH)) {
      return NextResponse.json(
        { 
          error: 'CLI config not found',
          message: `Config file not found at ${CLI_CONFIG_PATH}. Make sure you have the Orchestrate CLI installed and have added at least one environment.`,
          configPath: CLI_CONFIG_PATH
        },
        { status: 404 }
      );
    }

    // Read and parse the config file
    const configContent = await readFile(CLI_CONFIG_PATH, 'utf-8');
    const config = yaml.load(configContent) as CLIConfig;

    if (!config || !config.environments) {
      return NextResponse.json(
        { 
          error: 'Invalid config',
          message: 'The CLI config file does not contain any environments.',
          configPath: CLI_CONFIG_PATH
        },
        { status: 400 }
      );
    }

    const activeEnvName = config.context?.active_environment;
    const environments: SyncedEnvironment[] = [];

    // Convert CLI environments to our format
    for (const [name, envConfig] of Object.entries(config.environments)) {
      const url = envConfig.wxo_url;
      if (!url) continue;

      environments.push({
        name,
        url,
        type: inferEnvironmentType(url, envConfig.auth_type),
        isActive: name === activeEnvName,
        authType: envConfig.auth_type,
        iamUrl: envConfig.iam_url,
        bypassSsl: envConfig.bypass_ssl,
        verify: envConfig.verify,
      });
    }

    // Sort: active first, then alphabetically
    environments.sort((a, b) => {
      if (a.isActive && !b.isActive) return -1;
      if (!a.isActive && b.isActive) return 1;
      return a.name.localeCompare(b.name);
    });

    return NextResponse.json({
      success: true,
      environments,
      activeEnvironment: activeEnvName,
      configPath: CLI_CONFIG_PATH,
      count: environments.length
    });

  } catch (error) {
    console.error('Error reading CLI config:', error);
    return NextResponse.json(
      { 
        error: 'Failed to read config',
        message: error instanceof Error ? error.message : 'Unknown error occurred',
        configPath: CLI_CONFIG_PATH
      },
      { status: 500 }
    );
  }
}
