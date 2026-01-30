"use client";

import { useState } from "react";
import {
  Plus,
  Trash2,
  ExternalLink,
  Power,
  Globe,
  Check,
  Copy,
  MoreHorizontal,
  Wifi,
  WifiOff,
  Home,
  Cloud,
  Building2,
  Terminal,
  RefreshCw,
  Download,
  AlertCircle,
  FolderSync,
  ChevronDown,
  Zap,
  Key,
  Loader2,
  Link,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useEnvironmentStore, useDashboardStore } from "@/lib/store";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import type { OrchestrateEnvironment, EnvironmentConfig } from "@/types/orchestrate";

// Synced environment type from API
interface SyncedEnvironment {
  name: string;
  url: string;
  type: OrchestrateEnvironment["type"];
  isActive: boolean;
  authType?: string;
  iamUrl?: string;
  bypassSsl?: boolean;
  verify?: string;
}

interface SyncResponse {
  success?: boolean;
  environments?: SyncedEnvironment[];
  activeEnvironment?: string;
  configPath?: string;
  count?: number;
  error?: string;
  message?: string;
}

// Copy button component
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(label ? `${label} copied` : "Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy}>
      {copied ? (
        <Check className="h-3 w-3 text-green-500" />
      ) : (
        <Copy className="h-3 w-3" />
      )}
    </Button>
  );
}

// Add Environment Dialog
function AddEnvironmentDialog({
  open,
  onOpenChange,
  onAdd,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onAdd: (config: EnvironmentConfig) => void;
}) {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<OrchestrateEnvironment["type"]>("mcsp");
  const [apiKey, setApiKey] = useState("");

  const handleSubmit = () => {
    if (!name.trim() || !url.trim()) {
      toast.error("Name and URL are required");
      return;
    }

    onAdd({
      name: name.trim(),
      url: url.trim(),
      type,
      apiKey: apiKey.trim() || undefined,
    });

    // Reset form
    setName("");
    setUrl("");
    setType("mcsp");
    setApiKey("");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Environment</DialogTitle>
          <DialogDescription>
            Add a new Orchestrate environment. This is equivalent to running{" "}
            <code className="bg-muted px-1 rounded">orchestrate env add</code>
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="env-name">Name</Label>
            <Input
              id="env-name"
              placeholder="e.g., production, staging"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              A unique identifier for this environment
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-url">URL</Label>
            <Input
              id="env-url"
              placeholder="https://api.watson-orchestrate.ibm.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-type">Type</Label>
            <Select value={type} onValueChange={(v) => setType(v as OrchestrateEnvironment["type"])}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="local">Local (Developer Edition)</SelectItem>
                <SelectItem value="ibm_iam">IBM IAM</SelectItem>
                <SelectItem value="mcsp">MCSP (IBM Cloud)</SelectItem>
                <SelectItem value="mcsp_v1">MCSP v1</SelectItem>
                <SelectItem value="mcsp_v2">MCSP v2</SelectItem>
                <SelectItem value="cpd">Cloud Pak for Data</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-apikey">API Key (Optional)</Label>
            <Input
              id="env-apikey"
              type="password"
              placeholder="Enter API key"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">
              Required for activation. Can be added later.
            </p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSubmit}>Add Environment</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Environment type icon
function EnvironmentTypeIcon({ type }: { type: OrchestrateEnvironment["type"] }) {
  switch (type) {
    case "local":
      return <Home className="h-4 w-4" />;
    case "cpd":
      return <Building2 className="h-4 w-4" />;
    default:
      return <Cloud className="h-4 w-4" />;
  }
}

// Environment type badge
function EnvironmentTypeBadge({ type }: { type: OrchestrateEnvironment["type"] }) {
  const labels: Record<OrchestrateEnvironment["type"], string> = {
    local: "Local",
    ibm_iam: "IBM IAM",
    mcsp: "MCSP",
    mcsp_v1: "MCSP v1",
    mcsp_v2: "MCSP v2",
    cpd: "CPD",
  };

  const variants: Record<OrchestrateEnvironment["type"], "default" | "secondary" | "outline"> = {
    local: "secondary",
    ibm_iam: "default",
    mcsp: "default",
    mcsp_v1: "default",
    mcsp_v2: "default",
    cpd: "outline",
  };

  return (
    <Badge variant={variants[type]} className="text-xs">
      {labels[type]}
    </Badge>
  );
}

// Environment Card Component
function EnvironmentCard({
  env,
  onActivate,
  onDelete,
  onUpdateApiKey,
  onConnect,
  onDisconnect,
}: {
  env: OrchestrateEnvironment;
  onActivate: () => void;
  onDelete: () => void;
  onUpdateApiKey: (apiKey: string) => void;
  onConnect: () => Promise<void>;
  onDisconnect: () => void;
}) {
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [isConnecting, setIsConnecting] = useState(false);

  const handleConnect = async () => {
    if (!env.apiKey) {
      setShowApiKeyDialog(true);
      return;
    }
    setIsConnecting(true);
    try {
      await onConnect();
    } finally {
      setIsConnecting(false);
    }
  };

  const handleUpdateApiKey = () => {
    onUpdateApiKey(apiKey);
    setApiKey("");
    setShowApiKeyDialog(false);
    toast.success("API key updated");
  };

  return (
    <>
      <Card className={env.isActive ? "border-primary bg-primary/5" : ""}>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className={`p-2 rounded-lg ${env.isActive ? "bg-primary/10" : "bg-muted"}`}>
                <EnvironmentTypeIcon type={env.type} />
              </div>
              <div>
                <CardTitle className="text-lg flex items-center gap-2">
                  {env.name}
                  {env.isActive && (
                    <Badge className="text-xs bg-green-500 hover:bg-green-600 text-white">
                      <Zap className="h-3 w-3 mr-1" />
                      Active
                    </Badge>
                  )}
                </CardTitle>
                <CardDescription className="flex items-center gap-2 mt-1">
                  <Globe className="h-3 w-3" />
                  <span className="truncate max-w-[300px]">{env.url}</span>
                  <CopyButton text={env.url} label="URL" />
                </CardDescription>
              </div>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="h-8 w-8">
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {!env.isActive && (
                  <DropdownMenuItem onClick={onActivate}>
                    <Power className="mr-2 h-4 w-4" />
                    Activate
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => setShowApiKeyDialog(true)}>
                  <Check className="mr-2 h-4 w-4" />
                  {env.apiKey ? "Update" : "Set"} API Key
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => window.open(env.url, "_blank")}>
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open URL
                </DropdownMenuItem>
                {env.isConnected && (
                  <DropdownMenuItem onClick={onDisconnect}>
                    <WifiOff className="mr-2 h-4 w-4" />
                    Disconnect
                  </DropdownMenuItem>
                )}
                {env.name !== "local" && (
                  <>
                    <DropdownMenuSeparator />
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <DropdownMenuItem
                          onSelect={(e) => e.preventDefault()}
                          className="text-destructive"
                        >
                          <Trash2 className="mr-2 h-4 w-4" />
                          Delete
                        </DropdownMenuItem>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Environment</AlertDialogTitle>
                          <AlertDialogDescription>
                            Are you sure you want to delete the &quot;{env.name}&quot; environment?
                            This action cannot be undone.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={onDelete}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <EnvironmentTypeBadge type={env.type} />
              {env.apiKey ? (
                <Badge variant="outline" className="text-xs text-green-600 border-green-600">
                  <Key className="h-3 w-3 mr-1" />
                  API Key Set
                </Badge>
              ) : (
                <Badge variant="outline" className="text-xs text-orange-500 border-orange-500">
                  <Key className="h-3 w-3 mr-1" />
                  No API Key
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {env.isConnected ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onDisconnect}
                  className="h-7 text-green-600 border-green-600 hover:bg-green-50 hover:text-green-700"
                >
                  <Wifi className="h-3 w-3 mr-1" />
                  Connected
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleConnect}
                  disabled={isConnecting}
                  className="h-7"
                >
                  {isConnecting ? (
                    <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                  ) : (
                    <Link className="h-3 w-3 mr-1" />
                  )}
                  {env.apiKey ? 'Connect' : 'Set API Key'}
                </Button>
              )}
            </div>
          </div>
          {env.lastActivated && (
            <p className="text-xs text-muted-foreground mt-3">
              Last activated: {new Date(env.lastActivated).toLocaleString()}
            </p>
          )}
        </CardContent>
      </Card>

      {/* API Key Dialog */}
      <Dialog open={showApiKeyDialog} onOpenChange={setShowApiKeyDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{env.apiKey ? "Update" : "Set"} API Key</DialogTitle>
            <DialogDescription>
              Enter the API key for the &quot;{env.name}&quot; environment
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="api-key">API Key</Label>
              <Input
                id="api-key"
                type="password"
                placeholder="Enter API key"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApiKeyDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleUpdateApiKey}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function EnvironmentsPage() {
  const {
    environments,
    activeEnvironmentName,
    addEnvironment,
    removeEnvironment,
    setActiveEnvironment,
    updateEnvironment,
  } = useEnvironmentStore();

  const [showAddDialog, setShowAddDialog] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showSyncDialog, setShowSyncDialog] = useState(false);
  const [syncedEnvs, setSyncedEnvs] = useState<SyncedEnvironment[]>([]);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [configPath, setConfigPath] = useState<string>("");

  const handleSyncFromCLI = async () => {
    setIsSyncing(true);
    setSyncError(null);
    
    try {
      const response = await fetch('/api/orchestrate/sync-env');
      const data: SyncResponse = await response.json();
      
      if (!response.ok || data.error) {
        setSyncError(data.message || data.error || 'Failed to sync from CLI');
        setSyncedEnvs([]);
        setShowSyncDialog(true);
        return;
      }
      
      if (data.environments && data.environments.length > 0) {
        setSyncedEnvs(data.environments);
        setConfigPath(data.configPath || '');
        setShowSyncDialog(true);
      } else {
        toast.info('No environments found in CLI config');
      }
    } catch (error) {
      setSyncError(error instanceof Error ? error.message : 'Failed to connect to sync API');
      setShowSyncDialog(true);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportEnvironments = (envsToImport: SyncedEnvironment[]) => {
    let imported = 0;
    let updated = 0;
    
    for (const syncedEnv of envsToImport) {
      const existingEnv = environments.find(e => e.name === syncedEnv.name);
      
      if (existingEnv) {
        // Update existing environment
        updateEnvironment(syncedEnv.name, {
          url: syncedEnv.url,
          type: syncedEnv.type,
        });
        updated++;
      } else {
        // Add new environment
        addEnvironment({
          name: syncedEnv.name,
          url: syncedEnv.url,
          type: syncedEnv.type,
        });
        imported++;
      }
    }
    
    // Set the active environment if one is marked
    const activeFromCLI = envsToImport.find(e => e.isActive);
    if (activeFromCLI) {
      setActiveEnvironment(activeFromCLI.name);
    }
    
    setShowSyncDialog(false);
    
    if (imported > 0 && updated > 0) {
      toast.success(`Imported ${imported} and updated ${updated} environments`);
    } else if (imported > 0) {
      toast.success(`Imported ${imported} environment${imported > 1 ? 's' : ''}`);
    } else if (updated > 0) {
      toast.success(`Updated ${updated} environment${updated > 1 ? 's' : ''}`);
    }
  };

  const handleAddEnvironment = (config: EnvironmentConfig) => {
    addEnvironment(config);
    toast.success(`Environment "${config.name}" added`);
  };

  const handleActivate = (name: string) => {
    setActiveEnvironment(name);
    toast.success(`Environment "${name}" activated`);
  };

  const handleDelete = (name: string) => {
    removeEnvironment(name);
    toast.success(`Environment "${name}" deleted`);
  };

  const handleUpdateApiKey = (name: string, apiKey: string) => {
    updateEnvironment(name, { apiKey });
  };

  const handleConnect = async (name: string) => {
    const env = environments.find(e => e.name === name);
    if (!env?.apiKey) {
      toast.error('Please set an API key first');
      return;
    }

    try {
      const response = await fetch('/api/orchestrate/test-connection', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-orchestrate-endpoint': env.url,
          'x-orchestrate-apikey': env.apiKey,
          'x-orchestrate-deployment': env.type || 'local',
        },
      });

      const data = await response.json();

      if (response.ok && data.success) {
        updateEnvironment(name, { isConnected: true });
        toast.success(`Connected to "${name}" successfully!`);
        
        // Invalidate dashboard caches and trigger data refresh
        // This ensures dashboard shows fresh data when navigating there
        useDashboardStore.getState().invalidateAllCaches();
      } else {
        updateEnvironment(name, { isConnected: false });
        toast.error(data.error || `Failed to connect to "${name}"`);
      }
    } catch (error) {
      updateEnvironment(name, { isConnected: false });
      toast.error(`Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  };

  const handleDisconnect = (name: string) => {
    updateEnvironment(name, { isConnected: false });
    toast.success(`Disconnected from "${name}"`);
    
    // Invalidate dashboard caches since we're no longer connected
    useDashboardStore.getState().invalidateAllCaches();
  };

  const activeEnv = environments.find((e) => e.name === activeEnvironmentName);
  const otherEnvs = environments.filter((e) => e.name !== activeEnvironmentName);
  const [cliRefOpen, setCliRefOpen] = useState(false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Environments</h1>
          <p className="text-muted-foreground">
            Manage your Orchestrate environments and connections
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleSyncFromCLI} disabled={isSyncing}>
            {isSyncing ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <FolderSync className="mr-2 h-4 w-4" />
            )}
            Sync from CLI
          </Button>
          <Button onClick={() => setShowAddDialog(true)}>
            <Plus className="mr-2 h-4 w-4" />
            Add Environment
          </Button>
        </div>
      </div>

      {/* Stats Summary */}
      <div className="grid grid-cols-3 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Environments</p>
                <p className="text-2xl font-bold">{environments.length}</p>
              </div>
              <Globe className="h-8 w-8 text-muted-foreground/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Active</p>
                <p className="text-2xl font-bold">{activeEnv?.name || 'None'}</p>
              </div>
              <Zap className="h-8 w-8 text-primary/50" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Connected</p>
                <p className="text-2xl font-bold">{environments.filter(e => e.isConnected).length}</p>
              </div>
              <Wifi className="h-8 w-8 text-green-500/50" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Active Environment - Prominent Display */}
      {activeEnv && (
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            Active Environment
          </h2>
          <EnvironmentCard
            env={activeEnv}
            onActivate={() => handleActivate(activeEnv.name)}
            onDelete={() => handleDelete(activeEnv.name)}
            onUpdateApiKey={(apiKey) => handleUpdateApiKey(activeEnv.name, apiKey)}
            onConnect={() => handleConnect(activeEnv.name)}
            onDisconnect={() => handleDisconnect(activeEnv.name)}
          />
        </div>
      )}

      {/* Other Environments */}
      {otherEnvs.length > 0 && (
        <div>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Globe className="h-4 w-4 text-muted-foreground" />
            Other Environments ({otherEnvs.length})
          </h2>
          <div className="grid gap-4">
            {otherEnvs.map((env) => (
              <EnvironmentCard
                key={env.name}
                env={env}
                onActivate={() => handleActivate(env.name)}
                onDelete={() => handleDelete(env.name)}
                onUpdateApiKey={(apiKey) => handleUpdateApiKey(env.name, apiKey)}
                onConnect={() => handleConnect(env.name)}
                onDisconnect={() => handleDisconnect(env.name)}
              />
            ))}
          </div>
        </div>
      )}

      {environments.length === 0 && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Globe className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-medium mb-2">No environments configured</h3>
            <p className="text-muted-foreground text-center mb-4">
              Add an environment to connect to an Orchestrate deployment
            </p>
            <Button onClick={() => setShowAddDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Environment
            </Button>
          </CardContent>
        </Card>
      )}

      {/* CLI Reference - Collapsible */}
      <Collapsible open={cliRefOpen} onOpenChange={setCliRefOpen}>
        <Card>
          <CollapsibleTrigger asChild>
            <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Terminal className="h-5 w-5" />
                    CLI Reference
                  </CardTitle>
                  <CardDescription>
                    Equivalent CLI commands for environment management
                  </CardDescription>
                </div>
                <ChevronDown className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${cliRefOpen ? 'rotate-180' : ''}`} />
              </div>
            </CardHeader>
          </CollapsibleTrigger>
          <CollapsibleContent>
            <CardContent className="space-y-3 pt-0">
              <div className="flex items-center justify-between p-2 bg-muted rounded-md font-mono text-sm">
                <code>orchestrate env list</code>
                <CopyButton text="orchestrate env list" />
              </div>
              <div className="flex items-center justify-between p-2 bg-muted rounded-md font-mono text-sm">
                <code>orchestrate env add --name &lt;name&gt; --url &lt;url&gt; --type &lt;type&gt;</code>
                <CopyButton text="orchestrate env add --name <name> --url <url> --type <type>" />
              </div>
              <div className="flex items-center justify-between p-2 bg-muted rounded-md font-mono text-sm">
                <code>orchestrate env activate &lt;name&gt;</code>
                <CopyButton text="orchestrate env activate <name>" />
              </div>
              <div className="flex items-center justify-between p-2 bg-muted rounded-md font-mono text-sm">
                <code>orchestrate env remove &lt;name&gt;</code>
                <CopyButton text="orchestrate env remove <name>" />
              </div>
            </CardContent>
          </CollapsibleContent>
        </Card>
      </Collapsible>

      {/* Add Environment Dialog */}
      <AddEnvironmentDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onAdd={handleAddEnvironment}
      />

      {/* Sync from CLI Dialog */}
      <Dialog open={showSyncDialog} onOpenChange={setShowSyncDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FolderSync className="h-5 w-5" />
              Sync Environments from CLI
            </DialogTitle>
            <DialogDescription>
              {syncError ? (
                "There was an issue reading the CLI configuration."
              ) : (
                <>
                  Found {syncedEnvs.length} environment{syncedEnvs.length !== 1 ? 's' : ''} in your CLI config.
                  Select which ones to import.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          
          {syncError ? (
            <div className="py-4">
              <div className="flex items-start gap-3 p-4 bg-destructive/10 text-destructive rounded-lg">
                <AlertCircle className="h-5 w-5 mt-0.5" />
                <div>
                  <p className="font-medium">Error reading CLI config</p>
                  <p className="text-sm mt-1">{syncError}</p>
                  {configPath && (
                    <p className="text-xs mt-2 opacity-75">
                      Config path: {configPath}
                    </p>
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="py-4 space-y-3 max-h-[400px] overflow-y-auto">
              {syncedEnvs.map((env) => {
                const existingEnv = environments.find(e => e.name === env.name);
                return (
                  <div
                    key={env.name}
                    className={`p-4 rounded-lg border ${env.isActive ? 'border-primary bg-primary/5' : 'bg-muted/50'}`}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-lg ${env.isActive ? 'bg-primary/10' : 'bg-muted'}`}>
                          <EnvironmentTypeIcon type={env.type} />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{env.name}</span>
                            {env.isActive && (
                              <Badge variant="default" className="text-xs">Active in CLI</Badge>
                            )}
                            {existingEnv && (
                              <Badge variant="outline" className="text-xs">Already exists</Badge>
                            )}
                          </div>
                          <p className="text-sm text-muted-foreground truncate max-w-[400px]">
                            {env.url}
                          </p>
                        </div>
                      </div>
                      <EnvironmentTypeBadge type={env.type} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSyncDialog(false)}>
              Cancel
            </Button>
            {!syncError && syncedEnvs.length > 0 && (
              <Button onClick={() => handleImportEnvironments(syncedEnvs)}>
                <Download className="mr-2 h-4 w-4" />
                Import All ({syncedEnvs.length})
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
