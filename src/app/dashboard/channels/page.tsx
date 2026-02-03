'use client';

import * as React from 'react';
import { useEnvironmentStore } from '@/lib/store';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  RefreshCw,
  Globe,
  MessageSquare,
  Code,
  Copy,
  Check,
  AlertCircle,
  Bot,
  Smartphone,
  Shield,
  Info,
  Search,
  ChevronDown,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Agent } from '@/types/orchestrate';

interface WebchatEmbedConfig {
  agentName: string;
  agentId: string;
  environment: 'draft' | 'live';
  showLauncher: boolean;
  customStyles: boolean;
  headerTitle?: string;
}

function WebchatEmbedGenerator({
  agent,
  apiEndpoint,
}: {
  agent: Agent;
  apiEndpoint: string;
}) {
  const [config, setConfig] = React.useState<WebchatEmbedConfig>({
    agentName: agent.name,
    agentId: agent.id || '',
    environment: 'draft',
    showLauncher: true,
    customStyles: false,
    headerTitle: agent.displayName || agent.name,
  });
  const [copied, setCopied] = React.useState(false);
  const [copiedHtml, setCopiedHtml] = React.useState(false);

  // Generate the embed script based on configuration
  const generateEmbedScript = React.useCallback(() => {
    // Extract base URL without /api suffix
    const baseUrl = apiEndpoint.replace(/\/api\/?$/, '');
    
    const script = `<script
  src="${baseUrl}/web-chat-embed/client.js"
  agentName="${config.agentName}"
  environment="${config.environment}"
  showLauncher="${config.showLauncher}"${config.headerTitle ? `
  headerTitle="${config.headerTitle}"` : ''}
></script>`;

    return script;
  }, [apiEndpoint, config]);

  // Generate full HTML example
  const generateHtmlExample = React.useCallback(() => {
    const script = generateEmbedScript();
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${config.headerTitle || config.agentName} - Chat</title>
</head>
<body>
  <div id="root"></div>
  
  <!-- watsonx Orchestrate Webchat Embed -->
  ${script}
</body>
</html>`;
  }, [generateEmbedScript, config]);

  const copyToClipboard = async (text: string, type: 'script' | 'html') => {
    await navigator.clipboard.writeText(text);
    if (type === 'script') {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } else {
      setCopiedHtml(true);
      setTimeout(() => setCopiedHtml(false), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="environment">Environment</Label>
          <Select
            value={config.environment}
            onValueChange={(value: 'draft' | 'live') =>
              setConfig({ ...config, environment: value })
            }
          >
            <SelectTrigger id="environment">
              <SelectValue placeholder="Select environment" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="draft">Draft (Testing)</SelectItem>
              <SelectItem value="live">Live (Production)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Draft for testing, Live for production deployment
          </p>
        </div>

        <div className="space-y-2">
          <Label htmlFor="headerTitle">Chat Header Title</Label>
          <Input
            id="headerTitle"
            value={config.headerTitle || ''}
            onChange={(e) =>
              setConfig({ ...config, headerTitle: e.target.value })
            }
            placeholder="Enter header title"
          />
          <p className="text-xs text-muted-foreground">
            Displayed at the top of the chat widget
          </p>
        </div>
      </div>

      {/* Embed Script */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Embed Script</Label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => copyToClipboard(generateEmbedScript(), 'script')}
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 mr-2 text-green-500" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" />
                Copy Script
              </>
            )}
          </Button>
        </div>
        <div className="relative">
          <pre className="bg-muted p-4 rounded-lg text-sm font-mono whitespace-pre-wrap break-all">
            <code>{generateEmbedScript()}</code>
          </pre>
        </div>
      </div>

      {/* Full HTML Example */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <Label>Full HTML Example</Label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => copyToClipboard(generateHtmlExample(), 'html')}
          >
            {copiedHtml ? (
              <>
                <Check className="h-4 w-4 mr-2 text-green-500" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 mr-2" />
                Copy HTML
              </>
            )}
          </Button>
        </div>
        <ScrollArea className="h-[250px]">
          <pre className="bg-muted p-4 rounded-lg text-sm font-mono whitespace-pre-wrap break-words">
            <code>{generateHtmlExample()}</code>
          </pre>
        </ScrollArea>
      </div>

      {/* Security Notice */}
      <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-4">
        <div className="flex gap-3">
          <Shield className="h-5 w-5 text-amber-500 flex-shrink-0 mt-0.5" />
          <div className="space-y-2">
            <h4 className="text-sm font-medium text-amber-700 dark:text-amber-400">
              Security Configuration Required
            </h4>
            <p className="text-sm text-muted-foreground">
              Security is enabled by default. You must configure cryptographic keys 
              before the embedded chat will initialize. Use the CLI command for full 
              security setup, or configure via the Orchestrate UI.
            </p>
            <code className="block bg-muted px-2 py-1.5 rounded text-xs break-all">
              orchestrate channels webchat embed --agent-name={config.agentName}
            </code>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ChannelsPage() {
  // Use reactive selectors for environment state
  const environments = useEnvironmentStore((state) => state.environments);
  const activeEnvironmentName = useEnvironmentStore((state) => state.activeEnvironmentName);
  const activeEnv = React.useMemo(
    () => environments.find((e) => e.name === activeEnvironmentName),
    [environments, activeEnvironmentName]
  );

  const [agents, setAgents] = React.useState<Agent[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [selectedAgent, setSelectedAgent] = React.useState<Agent | null>(null);
  const [embedDialogOpen, setEmbedDialogOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<'all' | 'deployed' | 'draft'>('all');

  // Filter agents based on search and status
  const filteredAgents = React.useMemo(() => {
    let filtered = agents;

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (agent) =>
          agent.name.toLowerCase().includes(query) ||
          agent.displayName?.toLowerCase().includes(query) ||
          agent.description?.toLowerCase().includes(query)
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter((agent) => {
        const status = agent.status?.toLowerCase() || 'draft';
        return status === statusFilter;
      });
    }

    return filtered;
  }, [agents, searchQuery, statusFilter]);

  const fetchAgents = React.useCallback(async () => {
    // Check if connected - local environments don't need API key
    const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
    const hasAuth = isLocalEnv || activeEnv?.apiKey;

    if (!hasAuth) {
      setError('No environment selected');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const headers: Record<string, string> = {
        'x-orchestrate-endpoint': activeEnv!.url,
        'x-orchestrate-deployment': activeEnv!.type || 'local',
      };
      
      // Only include API key for remote environments
      if (activeEnv?.apiKey) {
        headers['x-orchestrate-apikey'] = activeEnv.apiKey;
      }

      const response = await fetch('/api/orchestrate/agents', { headers });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch agents');
      }

      const data = await response.json();
      setAgents(data.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch agents');
    } finally {
      setLoading(false);
    }
  }, [activeEnv?.apiKey, activeEnv?.url, activeEnv?.type]);

  React.useEffect(() => {
    fetchAgents();
  }, [fetchAgents]);

  const handleGenerateEmbed = (agent: Agent) => {
    setSelectedAgent(agent);
    setEmbedDialogOpen(true);
  };

  // Check if connected - local environments don't need API key
  const isLocalEnv = activeEnv?.type === 'local' || activeEnv?.url?.includes('localhost');
  const hasAuth = isLocalEnv || activeEnv?.apiKey;

  if (!hasAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-200px)]">
        <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
        <h2 className="text-xl font-semibold mb-2">No Environment Selected</h2>
        <p className="text-muted-foreground text-center max-w-md">
          Please select an Orchestrate environment from the Environments page to manage channels.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Channels</h1>
          <p className="text-muted-foreground">
            Configure channels to connect your agents with users
          </p>
        </div>
        <Button onClick={fetchAgents} disabled={loading}>
          <RefreshCw className={cn('h-4 w-4 mr-2', loading && 'animate-spin')} />
          Refresh
        </Button>
      </div>

      {/* Channel Types Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-blue-500/10">
                <Globe className="h-6 w-6 text-blue-500" />
              </div>
              <div>
                <p className="font-medium">Web Chat</p>
                <p className="text-sm text-muted-foreground">Embed in websites</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-purple-500/10">
                <MessageSquare className="h-6 w-6 text-purple-500" />
              </div>
              <div>
                <p className="font-medium">Slack</p>
                <p className="text-sm text-muted-foreground">Slack workspace</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-green-500/10">
                <Smartphone className="h-6 w-6 text-green-500" />
              </div>
              <div>
                <p className="font-medium">WhatsApp</p>
                <p className="text-sm text-muted-foreground">Via Twilio</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Webchat Embed Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Code className="h-5 w-5" />
            Webchat Embed Generator
          </CardTitle>
          <CardDescription>
            Generate embed code to add your agents to web applications
          </CardDescription>
        </CardHeader>
        <CardContent>
          {error ? (
            <div className="flex flex-col items-center justify-center py-12">
              <AlertCircle className="h-12 w-12 text-destructive mb-4" />
              <p className="text-destructive font-medium">{error}</p>
              <Button variant="outline" onClick={fetchAgents} className="mt-4">
                Try Again
              </Button>
            </div>
          ) : loading ? (
            <div className="flex items-center justify-center py-12">
              <RefreshCw className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : agents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <Bot className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No agents available</p>
              <p className="text-sm text-muted-foreground mt-1">
                Create an agent first to generate embed code
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Search and Filter */}
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search agents..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" className="w-full sm:w-auto">
                      {statusFilter === 'all' ? 'All Status' : statusFilter === 'deployed' ? 'Deployed' : 'Draft'}
                      <ChevronDown className="h-4 w-4 ml-2" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onClick={() => setStatusFilter('all')}>
                      All Status
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setStatusFilter('deployed')}>
                      Deployed
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => setStatusFilter('draft')}>
                      Draft
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>

              {filteredAgents.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12">
                  <Search className="h-12 w-12 text-muted-foreground mb-4" />
                  <p className="text-muted-foreground">No agents found</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Try adjusting your search or filter
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-sm text-muted-foreground">
                    Select an agent to generate webchat embed code for your website.
                    {filteredAgents.length !== agents.length && (
                      <span className="ml-1">
                        Showing {filteredAgents.length} of {agents.length} agents.
                      </span>
                    )}
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filteredAgents.map((agent) => (
                  <Card
                    key={agent.id || agent.name}
                    className="cursor-pointer hover:border-primary/50 transition-colors"
                    onClick={() => handleGenerateEmbed(agent)}
                  >
                    <CardContent className="pt-6">
                      <div className="flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                            <Bot className="h-5 w-5 text-primary" />
                          </div>
                          <div>
                            <p className="font-medium">
                              {agent.displayName || agent.name}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {agent.name}
                            </p>
                          </div>
                        </div>
                        <Badge
                          variant={
                            agent.status?.toLowerCase() === 'deployed'
                              ? 'default'
                              : 'secondary'
                          }
                        >
                          {agent.status || 'Draft'}
                        </Badge>
                      </div>
                      <div className="mt-4">
                        <Button variant="outline" size="sm" className="w-full">
                          <Code className="h-4 w-4 mr-2" />
                          Generate Embed
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
                </>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Info Card */}
      <Card className="bg-muted/50">
        <CardContent className="pt-6">
          <div className="flex gap-4">
            <Info className="h-5 w-5 text-muted-foreground flex-shrink-0 mt-0.5" />
            <div className="space-y-2">
              <h4 className="font-medium">Additional Channel Types</h4>
              <p className="text-sm text-muted-foreground">
                For Slack, WhatsApp (Twilio), Facebook Messenger, Microsoft Teams, and phone channels,
                use the CLI commands or the Orchestrate UI. These integrations require additional
                configuration and credentials.
              </p>
              <div className="flex flex-wrap gap-2 mt-3">
                <Badge variant="outline">orchestrate channels create</Badge>
                <Badge variant="outline">orchestrate channels list-channels</Badge>
                <Badge variant="outline">orchestrate channels export</Badge>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Embed Dialog */}
      <Dialog open={embedDialogOpen} onOpenChange={setEmbedDialogOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Code className="h-5 w-5" />
              Webchat Embed for {selectedAgent?.displayName || selectedAgent?.name}
            </DialogTitle>
            <DialogDescription>
              Configure and copy the embed code for your web application
            </DialogDescription>
          </DialogHeader>

          {selectedAgent && activeEnv && (
            <WebchatEmbedGenerator
              agent={selectedAgent}
              apiEndpoint={activeEnv.url}
            />
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setEmbedDialogOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
