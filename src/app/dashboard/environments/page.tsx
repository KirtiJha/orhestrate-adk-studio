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
import { useEnvironmentStore } from "@/lib/store";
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
import type { OrchestrateEnvironment, EnvironmentConfig } from "@/types/orchestrate";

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
}: {
  env: OrchestrateEnvironment;
  onActivate: () => void;
  onDelete: () => void;
  onUpdateApiKey: (apiKey: string) => void;
}) {
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [apiKey, setApiKey] = useState("");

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
                    <Badge variant="default" className="text-xs">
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
              {env.apiKey && (
                <Badge variant="outline" className="text-xs">
                  <Check className="h-3 w-3 mr-1" />
                  API Key Set
                </Badge>
              )}
            </div>
            <div className="flex items-center gap-2">
              {env.isConnected ? (
                <Badge variant="default" className="bg-green-500">
                  <Wifi className="h-3 w-3 mr-1" />
                  Connected
                </Badge>
              ) : (
                <Badge variant="secondary">
                  <WifiOff className="h-3 w-3 mr-1" />
                  Not Connected
                </Badge>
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

  const activeEnv = environments.find((e) => e.name === activeEnvironmentName);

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
        <Button onClick={() => setShowAddDialog(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Environment
        </Button>
      </div>

      {/* Active Environment Banner */}
      {activeEnv && (
        <Card className="bg-primary/5 border-primary">
          <CardContent className="py-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-primary/10 rounded-lg">
                  <Globe className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="font-medium">Active Environment</p>
                  <p className="text-sm text-muted-foreground">
                    {activeEnv.name} • {activeEnv.url}
                  </p>
                </div>
              </div>
              <Badge variant={activeEnv.isConnected ? "default" : "secondary"}>
                {activeEnv.isConnected ? (
                  <>
                    <Wifi className="h-3 w-3 mr-1" />
                    Connected
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 mr-1" />
                    Not Connected
                  </>
                )}
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Environment List */}
      <div className="grid gap-4">
        {environments.map((env) => (
          <EnvironmentCard
            key={env.name}
            env={env}
            onActivate={() => handleActivate(env.name)}
            onDelete={() => handleDelete(env.name)}
            onUpdateApiKey={(apiKey) => handleUpdateApiKey(env.name, apiKey)}
          />
        ))}
      </div>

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

      {/* CLI Reference */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            CLI Reference
          </CardTitle>
          <CardDescription>
            Equivalent CLI commands for environment management
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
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
      </Card>

      {/* Add Environment Dialog */}
      <AddEnvironmentDialog
        open={showAddDialog}
        onOpenChange={setShowAddDialog}
        onAdd={handleAddEnvironment}
      />
    </div>
  );
}
