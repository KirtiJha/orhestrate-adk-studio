"use client";

import { useState } from "react";
import {
  ChevronRight,
  ChevronDown,
  Copy,
  Check,
  Terminal,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

// Command category type
interface CommandCategory {
  title: string;
  commands: CLICommand[];
}

// Individual command
export interface CLICommand {
  command: string;
  description: string;
  example?: string;
  flags?: { flag: string; description: string }[];
}

// Props for CLICommandsCard
interface CLICommandsCardProps {
  title?: string;
  description?: string;
  categories: CommandCategory[];
  docsUrl?: string;
  defaultOpen?: boolean;
  compact?: boolean;
}

// Copy button for commands
function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="h-3 w-3 text-green-500" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent>{copied ? "Copied!" : "Copy command"}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

// Individual command item
function CommandItem({ command, compact = false }: { command: CLICommand; compact?: boolean }) {
  const [expanded, setExpanded] = useState(false);

  if (compact) {
    return (
      <div className="flex items-center justify-between gap-2 p-2 bg-muted rounded-md">
        <code className="text-sm font-mono text-foreground truncate flex-1">
          {command.command}
        </code>
        <CopyButton text={command.command} />
      </div>
    );
  }

  const hasDetails = command.example || (command.flags && command.flags.length > 0);

  return (
    <div className="group">
      <div
        className={cn(
          "flex items-start gap-3 p-3 rounded-lg border bg-muted/30 transition-colors",
          hasDetails && "cursor-pointer hover:bg-muted/50"
        )}
        onClick={() => hasDetails && setExpanded(!expanded)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <code className="text-sm font-mono text-primary bg-primary/10 px-2 py-0.5 rounded break-all">
              {command.command}
            </code>
            <CopyButton text={command.command} />
          </div>
          <p className="text-sm text-muted-foreground mt-1.5">
            {command.description}
          </p>
        </div>
        {hasDetails && (
          <ChevronRight
            className={cn(
              "h-4 w-4 text-muted-foreground transition-transform shrink-0 mt-1",
              expanded && "rotate-90"
            )}
          />
        )}
      </div>

      {expanded && hasDetails && (
        <div className="mt-2 ml-4 pl-4 border-l-2 border-muted space-y-3">
          {command.example && (
            <div>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Example
              </span>
              <div className="flex items-center justify-between gap-2 mt-1 p-2 bg-background rounded-md border">
                <code className="text-xs font-mono text-muted-foreground break-all">
                  {command.example}
                </code>
                <CopyButton text={command.example} />
              </div>
            </div>
          )}

          {command.flags && command.flags.length > 0 && (
            <div>
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Common Flags
              </span>
              <div className="mt-1 space-y-1.5">
                {command.flags.map((flag, i) => (
                  <div key={i} className="flex items-start gap-2 text-xs">
                    <code className="font-mono text-primary bg-primary/5 px-1.5 py-0.5 rounded shrink-0">
                      {flag.flag}
                    </code>
                    <span className="text-muted-foreground">{flag.description}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Main CLI Commands Card component
export function CLICommandsCard({
  title = "CLI Commands",
  description,
  categories,
  docsUrl,
  defaultOpen = false,
  compact = false,
}: CLICommandsCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <Card className="border-dashed">
        <CollapsibleTrigger asChild>
          <CardHeader className="pb-3 cursor-pointer hover:bg-muted/30 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-gradient-to-br from-violet-500/10 to-purple-500/10">
                  <Terminal className="h-4 w-4 text-violet-500" />
                </div>
                <div>
                  <CardTitle className="text-sm font-medium flex items-center gap-2">
                    {title}
                    <Badge variant="secondary" className="text-xs font-normal">
                      {categories.reduce((acc, cat) => acc + cat.commands.length, 0)} commands
                    </Badge>
                  </CardTitle>
                  {description && (
                    <CardDescription className="text-xs mt-0.5">
                      {description}
                    </CardDescription>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2">
                {docsUrl && (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7"
                          onClick={(e) => {
                            e.stopPropagation();
                            window.open(docsUrl, "_blank");
                          }}
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>View CLI documentation</TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
                {isOpen ? (
                  <ChevronDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <CardContent className="pt-0 space-y-4">
            {categories.map((category, catIndex) => (
              <div key={catIndex}>
                {categories.length > 1 && (
                  <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 flex items-center gap-2">
                    <span className="h-px flex-1 bg-border" />
                    {category.title}
                    <span className="h-px flex-1 bg-border" />
                  </h4>
                )}
                <div className={cn("space-y-2", compact && "grid gap-2 sm:grid-cols-2")}>
                  {category.commands.map((cmd, cmdIndex) => (
                    <CommandItem key={cmdIndex} command={cmd} compact={compact} />
                  ))}
                </div>
              </div>
            ))}

            {docsUrl && (
              <div className="pt-2 border-t">
                <a
                  href={docsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-primary transition-colors flex items-center gap-1"
                >
                  View full CLI documentation
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}
          </CardContent>
        </CollapsibleContent>
      </Card>
    </Collapsible>
  );
}

// ============================================================================
// Pre-defined command sets for each page
// ============================================================================

export const agentCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate agents list",
        description: "List all agents in your active environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output in JSON format" },
        ],
      },
    ],
  },
  {
    title: "Import & Create",
    commands: [
      {
        command: "orchestrate agents import -f <file>",
        description: "Import an agent from a YAML, JSON, or Python file",
        example: "orchestrate agents import -f ./agents/my-agent.yaml",
        flags: [
          { flag: "-f, --file", description: "Path to agent configuration file" },
        ],
      },
    ],
  },
  {
    title: "Deploy & Manage",
    commands: [
      {
        command: "orchestrate agents deploy -n <name>",
        description: "Deploy an agent to make it live",
        example: "orchestrate agents deploy -n customer_support_agent",
        flags: [
          { flag: "-n, --name", description: "Name of the agent to deploy" },
        ],
      },
      {
        command: "orchestrate agents undeploy -n <name>",
        description: "Undeploy a live agent back to draft state",
        example: "orchestrate agents undeploy -n customer_support_agent",
      },
    ],
  },
  {
    title: "Export & Remove",
    commands: [
      {
        command: "orchestrate agents export -n <name> -k <kind> -o <output>",
        description: "Export an agent configuration to a file",
        example: "orchestrate agents export -n my_agent -k native -o ./export/agent.zip",
        flags: [
          { flag: "-n, --name", description: "Name of the agent to export" },
          { flag: "-k, --kind", description: "Agent type: native or external" },
          { flag: "-o, --output", description: "Output file path (zip or yaml)" },
          { flag: "--agent-only", description: "Export only agent config without dependencies" },
        ],
      },
      {
        command: "orchestrate agents remove -n <name> -k <kind>",
        description: "Remove an agent from your environment",
        example: "orchestrate agents remove -n old_agent -k native",
        flags: [
          { flag: "-n, --name", description: "Name of the agent to remove" },
          { flag: "-k, --kind", description: "Agent type: native or external" },
        ],
      },
    ],
  },
];

export const toolCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate tools list",
        description: "List all tools in your active environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output in JSON format" },
        ],
      },
    ],
  },
  {
    title: "Import",
    commands: [
      {
        command: "orchestrate tools import -k python -f <file>",
        description: "Import a Python tool from a file",
        example: "orchestrate tools import -k python -f ./tools/my_tool.py -r ./requirements.txt",
        flags: [
          { flag: "-k, --kind", description: "Tool type: python, openapi, langflow, flow" },
          { flag: "-f, --file", description: "Path to tool file" },
          { flag: "-r, --requirements", description: "Path to requirements.txt (for Python)" },
          { flag: "-a, --app-id", description: "Connection app_id to associate" },
        ],
      },
      {
        command: "orchestrate tools import -k openapi -f <spec> -a <app-id>",
        description: "Import tools from an OpenAPI specification",
        example: "orchestrate tools import -k openapi -f ./api/openapi.yaml -a my_api",
        flags: [
          { flag: "-f, --file", description: "Path to OpenAPI spec (yaml/json)" },
          { flag: "-a, --app-id", description: "Connection for authentication" },
        ],
      },
      {
        command: "orchestrate tools import -k langflow -n <flow-name>",
        description: "Import a Langflow tool by flow name",
        example: "orchestrate tools import -k langflow -n my_langflow_flow",
      },
    ],
  },
  {
    title: "Export & Remove",
    commands: [
      {
        command: "orchestrate tools export -n <name> -o <output>",
        description: "Export a tool configuration to a zip file",
        example: "orchestrate tools export -n my_tool -o ./export/tool.zip",
        flags: [
          { flag: "-n, --name", description: "Tool name to export" },
          { flag: "-o, --output", description: "Output zip file path" },
        ],
      },
      {
        command: "orchestrate tools remove -n <name>",
        description: "Remove a tool from your environment",
        example: "orchestrate tools remove -n obsolete_tool",
      },
    ],
  },
];

export const toolkitCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate toolkits list",
        description: "List all toolkits in your environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output" },
        ],
      },
    ],
  },
  {
    title: "Add Toolkit",
    commands: [
      {
        command: "orchestrate toolkits add --kind mcp --name <name> --command <cmd>",
        description: "Add a local MCP toolkit using a command",
        example: 'orchestrate toolkits add --kind mcp --name tavily --command "npx -y tavily-mcp@0.1.3" --tools "*"',
        flags: [
          { flag: "--kind, -k", description: "Toolkit type (currently: mcp)" },
          { flag: "--name, -n", description: "Name for the toolkit" },
          { flag: "--description", description: "Toolkit description" },
          { flag: "--command", description: "Command to start MCP server" },
          { flag: "--tools, -t", description: "Tools to import (* for all)" },
          { flag: "--app-id, -a", description: "Connection for environment variables" },
        ],
      },
      {
        command: "orchestrate toolkits add --kind mcp --url <url> --transport <protocol>",
        description: "Add a remote MCP toolkit from a URL",
        example: "orchestrate toolkits add --kind mcp --name remote-tools --url https://mcp.example.com --transport sse",
        flags: [
          { flag: "--url", description: "URL of the remote MCP server" },
          { flag: "--transport", description: "Protocol: sse or streamable-http" },
        ],
      },
      {
        command: "orchestrate toolkits add --kind mcp --package-root <path>",
        description: "Add a local MCP toolkit from source directory",
        example: 'orchestrate toolkits add --kind mcp --name my-toolkit --package-root ./mcp_server --command "python server.py"',
        flags: [
          { flag: "--package-root", description: "Root directory of MCP server" },
          { flag: "--package", description: "NPM or Python package name" },
          { flag: "--language, -l", description: "Package language: node or python" },
        ],
      },
    ],
  },
  {
    title: "Import & Export",
    commands: [
      {
        command: "orchestrate toolkits import -f <file>",
        description: "Import a toolkit from an exported file",
        example: "orchestrate toolkits import -f ./toolkit-export.zip",
      },
      {
        command: "orchestrate toolkits export -n <name> -o <output>",
        description: "Export a toolkit configuration",
        example: "orchestrate toolkits export -n my-toolkit -o ./export/toolkit.zip",
        flags: [
          { flag: "-n, --name", description: "Toolkit name to export" },
          { flag: "-o, --output", description: "Output file path" },
        ],
      },
    ],
  },
  {
    title: "Remove",
    commands: [
      {
        command: "orchestrate toolkits remove -n <name>",
        description: "Remove a toolkit from your environment",
        example: "orchestrate toolkits remove -n old-toolkit",
      },
    ],
  },
];

export const connectionCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate connections list",
        description: "List all connections in your environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output" },
        ],
      },
    ],
  },
  {
    title: "Add & Configure",
    commands: [
      {
        command: "orchestrate connections add -a <app_id>",
        description: "Register a new connection",
        example: "orchestrate connections add -a github_api",
        flags: [
          { flag: "-a, --app-id", description: "Unique application identifier" },
        ],
      },
      {
        command: "orchestrate connections configure -a <app_id> --env <env> -t <type> -k <kind>",
        description: "Configure a connection for an environment",
        example: "orchestrate connections configure -a github_api --env draft -t team -k oauth",
        flags: [
          { flag: "-a, --app-id", description: "Application ID to configure" },
          { flag: "--env", description: "Environment: draft or live" },
          { flag: "-t, --type", description: "Credential scope: team or member" },
          { flag: "-k, --kind", description: "Auth type: basic, oauth, key_value, bearer, etc." },
          { flag: "--server-url", description: "Server URL for the connection" },
        ],
      },
      {
        command: "orchestrate connections set-credentials -a <app_id> --env <env>",
        description: "Set credentials for a connection",
        example: 'orchestrate connections set-credentials -a github_api --env draft -e "API_KEY=xxx"',
        flags: [
          { flag: "-a, --app-id", description: "Application ID" },
          { flag: "--env", description: "Environment: draft or live" },
          { flag: "-e", description: "Environment variable in KEY=VALUE format" },
          { flag: "--username", description: "Username for basic auth" },
          { flag: "--password", description: "Password for basic auth" },
        ],
      },
    ],
  },
  {
    title: "Import & Export",
    commands: [
      {
        command: "orchestrate connections import -f <file>",
        description: "Import connection configuration from YAML",
        example: "orchestrate connections import -f ./connections/github.yaml",
        flags: [
          { flag: "-f, --file", description: "Path to connection YAML file" },
        ],
      },
      {
        command: "orchestrate connections export -a <app_id> -o <output>",
        description: "Export a connection configuration",
        example: "orchestrate connections export -a github_api -o ./export/github.yaml",
      },
    ],
  },
  {
    title: "Remove",
    commands: [
      {
        command: "orchestrate connections remove -a <app_id>",
        description: "Remove a connection from your environment",
        example: "orchestrate connections remove -a old_api",
      },
    ],
  },
];

export const environmentCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate env list",
        description: "List all configured environments",
      },
      {
        command: "orchestrate env current",
        description: "Show the currently active environment",
      },
    ],
  },
  {
    title: "Add & Activate",
    commands: [
      {
        command: "orchestrate env add -n <name> -u <url>",
        description: "Add a new environment configuration",
        example: "orchestrate env add -n production -u https://my-instance.orchestrate.ibm.com",
        flags: [
          { flag: "-n, --name", description: "Name for the environment" },
          { flag: "-u, --url", description: "Service instance URL" },
        ],
      },
      {
        command: "orchestrate env activate <name>",
        description: "Switch to a different environment",
        example: "orchestrate env activate production",
      },
    ],
  },
  {
    title: "Remove",
    commands: [
      {
        command: "orchestrate env remove <name>",
        description: "Remove an environment configuration",
        example: "orchestrate env remove old-staging",
      },
    ],
  },
];

export const knowledgeBaseCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate knowledge-bases list",
        description: "List all knowledge bases in your environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output" },
        ],
      },
    ],
  },
  {
    title: "Import",
    commands: [
      {
        command: "orchestrate knowledge-bases import -f <file>",
        description: "Import a knowledge base configuration",
        example: "orchestrate knowledge-bases import -f ./kb/product-docs.yaml",
        flags: [
          { flag: "-f, --file", description: "Path to knowledge base YAML file" },
        ],
      },
    ],
  },
  {
    title: "Export & Remove",
    commands: [
      {
        command: "orchestrate knowledge-bases export -n <name> -o <output>",
        description: "Export a knowledge base configuration",
        example: "orchestrate knowledge-bases export -n product-docs -o ./export/kb.yaml",
        flags: [
          { flag: "-n, --name", description: "Knowledge base name" },
          { flag: "-i, --id", description: "Knowledge base ID (alternative to name)" },
          { flag: "-o, --output", description: "Output YAML file path" },
        ],
      },
      {
        command: "orchestrate knowledge-bases remove --name <name>",
        description: "Remove a knowledge base",
        example: "orchestrate knowledge-bases remove --name old-docs",
      },
    ],
  },
];

export const modelCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate models list",
        description: "List all available models in your environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output" },
        ],
      },
    ],
  },
  {
    title: "Import",
    commands: [
      {
        command: "orchestrate models import -f <file>",
        description: "Import a custom model configuration",
        example: "orchestrate models import -f ./models/custom-llm.yaml",
        flags: [
          { flag: "-f, --file", description: "Path to model YAML specification" },
          { flag: "-a, --app-id", description: "Connection for API credentials" },
        ],
      },
    ],
  },
  {
    title: "Remove",
    commands: [
      {
        command: "orchestrate models remove -n <name>",
        description: "Remove a custom model from your environment",
        example: "orchestrate models remove -n virtual-model/my-custom-llm",
      },
    ],
  },
];

// Export documentation URLs
export const CLI_DOCS_URLS = {
  agents: "https://developer.watson-orchestrate.ibm.com/agents/import_agent",
  tools: "https://developer.watson-orchestrate.ibm.com/tools/manage_tool",
  toolkits: "https://developer.watson-orchestrate.ibm.com/tools/toolkits/local_mcp_toolkits",
  connections: "https://developer.watson-orchestrate.ibm.com/connections/build_connections",
  environments: "https://developer.watson-orchestrate.ibm.com/environment/initiate_environment",
  knowledgeBases: "https://developer.watson-orchestrate.ibm.com/knowledge_base/deploy_kb",
  models: "https://developer.watson-orchestrate.ibm.com/llm/managing_llm",
  flows: "https://developer.watson-orchestrate.ibm.com/tools/manage_tool",
};

export const flowCommands: CommandCategory[] = [
  {
    title: "List & View",
    commands: [
      {
        command: "orchestrate tools list",
        description: "List all tools (including flows) in your active environment",
        flags: [
          { flag: "-v, --verbose", description: "Show detailed output in JSON format" },
        ],
      },
    ],
  },
  {
    title: "Import",
    commands: [
      {
        command: "orchestrate tools import -k flow -f <file>",
        description: "Import a flow from a YAML/JSON file",
        example: "orchestrate tools import -k flow -f ./flows/my_flow.yaml",
        flags: [
          { flag: "-k, --kind", description: 'Set to "flow" for agentic workflows' },
          { flag: "-f, --file", description: "Path to flow definition file" },
        ],
      },
    ],
  },
  {
    title: "Export & Remove",
    commands: [
      {
        command: "orchestrate tools export -n <name> -o <output>",
        description: "Export a flow configuration to a zip file",
        example: "orchestrate tools export -n my_flow -o ./export/flow.zip",
        flags: [
          { flag: "-n, --name", description: "Flow name to export" },
          { flag: "-o, --output", description: "Output zip file path" },
        ],
      },
      {
        command: "orchestrate tools remove -n <name>",
        description: "Remove a flow from your environment",
        example: "orchestrate tools remove -n obsolete_flow",
      },
    ],
  },
];
