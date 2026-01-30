"use client";

import { useState } from "react";
import {
  Plus,
  Server,
  Trash2,
  Settings,
  ExternalLink,
  ChevronDown,
  ChevronRight,
  Power,
  Globe,
  Layers,
  Check,
  Copy,
  MoreHorizontal,
  Wifi,
  Home,
  Cloud,
  Building2,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useInstanceStore, useDashboardStore } from "@/lib/store";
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
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
import type { OrchestrateEnvironment } from "@/types/orchestrate";

// Copy button component
function CopyButton({ text, label }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success(label || "Copied to clipboard");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy}>
      {copied ? (
        <Check className="h-3 w-3 text-green-500" />
      ) : (
        <Copy className="h-3 w-3 text-muted-foreground" />
      )}
    </Button>
  );
}

// Add environment dialog
function AddEnvironmentDialog({
  instanceId,
  open,
  onOpenChange,
}: {
  instanceId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { addEnvironment } = useInstanceStore();
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [type, setType] = useState<OrchestrateEnvironment["type"]>("ibm_iam");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error("Environment name is required");
      return;
    }

    addEnvironment(instanceId, {
      name: name.trim(),
      url: url.trim() || undefined,
      type,
      isActive: false,
      isConnected: false,
    });

    toast.success(`Environment "${name}" added`);
    setName("");
    setUrl("");
    setType("ibm_iam");
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Environment</DialogTitle>
          <DialogDescription>
            Add a new environment to this instance. Environments are like
            different Orchestrate servers (e.g., local, staging, production).
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="env-name">Environment Name</Label>
            <Input
              id="env-name"
              placeholder="e.g., production, staging"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-url">Service Instance URL (Optional)</Label>
            <Input
              id="env-url"
              placeholder="https://api.watsonx-orchestrate.ibm.com"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="env-type">Authentication Type</Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as OrchestrateEnvironment["type"])}
            >
              <SelectTrigger id="env-type">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="local">Local (Developer Edition)</SelectItem>
                <SelectItem value="ibm_iam">IBM Cloud (IAM)</SelectItem>
                <SelectItem value="mcsp">AWS (MCSP)</SelectItem>
                <SelectItem value="cpd">On-Premises (CPD)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit">Add Environment</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Environment row component
function EnvironmentRow({
  env,
  instanceId,
  isInstanceActive,
}: {
  env: OrchestrateEnvironment;
  instanceId: string;
  isInstanceActive: boolean;
}) {
  const { setActiveEnvironment, removeEnvironment, setActiveInstance } = useInstanceStore();
  const { invalidateAllCaches } = useDashboardStore();

  const handleActivate = () => {
    // First make sure this instance is active
    if (!isInstanceActive) {
      setActiveInstance(instanceId);
    }
    setActiveEnvironment(instanceId, env.name);
    invalidateAllCaches();
    toast.success(`Switched to "${env.name}" environment`);
  };

  const handleDelete = () => {
    removeEnvironment(instanceId, env.name);
    toast.success(`Environment "${env.name}" removed`);
  };

  const getTypeIcon = () => {
    switch (env.type) {
      case "local":
        return <Home className="h-3.5 w-3.5" />;
      case "ibm_iam":
        return <Cloud className="h-3.5 w-3.5" />;
      case "mcsp":
      case "mcsp_v1":
      case "mcsp_v2":
        return <Cloud className="h-3.5 w-3.5" />;
      case "cpd":
        return <Building2 className="h-3.5 w-3.5" />;
      default:
        return <Globe className="h-3.5 w-3.5" />;
    }
  };

  const getTypeBadge = () => {
    switch (env.type) {
      case "local":
        return (
          <Badge variant="outline" className="text-xs">
            Local
          </Badge>
        );
      case "ibm_iam":
        return (
          <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-200">
            IBM Cloud
          </Badge>
        );
      case "mcsp":
      case "mcsp_v1":
      case "mcsp_v2":
        return (
          <Badge variant="outline" className="text-xs bg-orange-500/10 text-orange-600 border-orange-200">
            AWS
          </Badge>
        );
      case "cpd":
        return (
          <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 border-purple-200">
            CPD
          </Badge>
        );
      default:
        return <Badge variant="outline" className="text-xs">{env.type || "Unknown"}</Badge>;
    }
  };

  return (
    <div
      className={`flex items-center justify-between py-2.5 px-3 rounded-lg transition-colors ${
        env.isActive
          ? "bg-primary/5 border border-primary/20"
          : "bg-muted/30 hover:bg-muted/50"
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`p-1.5 rounded ${env.isActive ? "bg-primary/10" : "bg-muted"}`}>
          {getTypeIcon()}
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-sm">{env.name}</span>
            {env.isActive && isInstanceActive && (
              <Badge className="text-xs bg-green-500/10 text-green-600 border-green-200">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1 animate-pulse" />
                Active
              </Badge>
            )}
            {getTypeBadge()}
          </div>
          {env.url && (
            <p className="text-xs text-muted-foreground truncate max-w-[200px]">
              {env.url}
            </p>
          )}
        </div>
      </div>
      <div className="flex items-center gap-1">
        {(!env.isActive || !isInstanceActive) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-7 text-xs"
            onClick={handleActivate}
          >
            <Power className="h-3 w-3 mr-1" />
            Activate
          </Button>
        )}
        {env.name !== "local" && (
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="ghost" size="icon" className="h-7 w-7">
                <Trash2 className="h-3.5 w-3.5 text-red-500" />
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Remove Environment?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will remove the &quot;{env.name}&quot; environment from this instance.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={handleDelete}
                  className="bg-red-600 hover:bg-red-700"
                >
                  Remove
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </div>
  );
}

// Instance card component
function InstanceCard({
  instance,
  isActive,
}: {
  instance: ReturnType<typeof useInstanceStore.getState>["instances"][0];
  isActive: boolean;
}) {
  const { setActiveInstance, removeInstance } = useInstanceStore();
  const { invalidateAllCaches } = useDashboardStore();
  const [expanded, setExpanded] = useState(isActive);
  const [addEnvOpen, setAddEnvOpen] = useState(false);

  const handleSetActive = () => {
    setActiveInstance(instance.id);
    invalidateAllCaches();
    toast.success(`Switched to "${instance.name}"`);
  };

  const handleDelete = () => {
    removeInstance(instance.id);
    invalidateAllCaches();
    toast.success(`Instance "${instance.name}" removed`);
  };

  const envs = instance.environments || [];
  const activeEnv = envs.find((e) => e.name === instance.activeEnvironment);

  const getDeploymentBadge = () => {
    switch (instance.deploymentType) {
      case "local":
        return (
          <Badge variant="outline" className="text-xs">
            <Home className="h-3 w-3 mr-1" />
            Local
          </Badge>
        );
      case "ibm_cloud":
        return (
          <Badge variant="outline" className="text-xs bg-blue-500/10 text-blue-600 border-blue-200">
            <Cloud className="h-3 w-3 mr-1" />
            IBM Cloud
          </Badge>
        );
      case "aws":
        return (
          <Badge variant="outline" className="text-xs bg-orange-500/10 text-orange-600 border-orange-200">
            <Cloud className="h-3 w-3 mr-1" />
            AWS
          </Badge>
        );
      case "cpd":
        return (
          <Badge variant="outline" className="text-xs bg-purple-500/10 text-purple-600 border-purple-200">
            <Building2 className="h-3 w-3 mr-1" />
            CPD
          </Badge>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Card className={isActive ? "border-primary ring-1 ring-primary" : ""}>
        <Collapsible open={expanded} onOpenChange={setExpanded}>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className={`p-2 rounded-lg ${isActive ? "bg-primary/10" : "bg-muted"}`}>
                  <Server className={`h-5 w-5 ${isActive ? "text-primary" : ""}`} />
                </div>
                <div>
                  <CardTitle className="text-lg flex items-center gap-2">
                    {instance.name}
                    {isActive && (
                      <Badge className="bg-green-500/10 text-green-600 border-green-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1 animate-pulse" />
                        Connected
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-0.5">
                    <span className="truncate max-w-[200px]">{instance.apiEndpoint}</span>
                    <CopyButton text={instance.apiEndpoint} label="Copied endpoint" />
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
                  {!isActive && (
                    <DropdownMenuItem onClick={handleSetActive}>
                      <Power className="h-4 w-4 mr-2" />
                      Connect
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={() => window.open(instance.apiEndpoint, "_blank")}
                  >
                    <ExternalLink className="h-4 w-4 mr-2" />
                    Open in Browser
                  </DropdownMenuItem>
                  <DropdownMenuItem>
                    <Settings className="h-4 w-4 mr-2" />
                    Settings
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <DropdownMenuItem
                        onSelect={(e) => e.preventDefault()}
                        className="text-red-600"
                      >
                        <Trash2 className="h-4 w-4 mr-2" />
                        Delete
                      </DropdownMenuItem>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Delete Instance?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will remove &quot;{instance.name}&quot; and all its
                          environments from your dashboard. This cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={handleDelete}
                          className="bg-red-600 hover:bg-red-700"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent className="pb-4">
            {/* Quick Info */}
            <div className="flex flex-wrap items-center gap-2 mb-3">
              {getDeploymentBadge()}
              <Badge variant="secondary" className="text-xs">
                <Layers className="h-3 w-3 mr-1" />
                {envs.length} environment{envs.length !== 1 ? "s" : ""}
              </Badge>
              {activeEnv && (
                <Badge variant="outline" className="text-xs">
                  Active: {activeEnv.name}
                </Badge>
              )}
            </div>

            {/* Environments Section */}
            <CollapsibleTrigger asChild>
              <Button
                variant="ghost"
                className="w-full justify-between h-9 px-2 hover:bg-muted/50"
              >
                <span className="text-sm font-medium flex items-center gap-2">
                  <Globe className="h-4 w-4" />
                  Environments
                </span>
                {expanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </Button>
            </CollapsibleTrigger>

            <CollapsibleContent className="mt-2 space-y-2">
              {envs.map((env) => (
                <EnvironmentRow
                  key={env.name}
                  env={env}
                  instanceId={instance.id}
                  isInstanceActive={isActive}
                />
              ))}

              {/* Add Environment Button */}
              <Button
                variant="outline"
                size="sm"
                className="w-full mt-2"
                onClick={() => setAddEnvOpen(true)}
              >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Environment
              </Button>
            </CollapsibleContent>

            {/* Quick Actions (collapsed state) */}
            {!expanded && (
              <div className="flex items-center gap-2 mt-2">
                {!isActive && (
                  <Button variant="outline" size="sm" onClick={handleSetActive}>
                    <Power className="h-3.5 w-3.5 mr-1" />
                    Connect
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpanded(true)}
                >
                  <Layers className="h-3.5 w-3.5 mr-1" />
                  Manage Environments
                </Button>
              </div>
            )}
          </CardContent>
        </Collapsible>
      </Card>

      <AddEnvironmentDialog
        instanceId={instance.id}
        open={addEnvOpen}
        onOpenChange={setAddEnvOpen}
      />
    </>
  );
}

export default function InstancesPage() {
  const { instances, activeInstanceId } = useInstanceStore();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Instances</h1>
          <p className="text-muted-foreground mt-2">
            Manage your Orchestrate instance connections and environments
          </p>
        </div>
        <Link href="/dashboard/instances/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Instance
          </Button>
        </Link>
      </div>

      {/* CLI Reference */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">CLI Commands</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <div className="flex items-start gap-2">
            <code className="text-xs bg-muted px-2 py-1 rounded flex-1">
              orchestrate env list
            </code>
            <span className="text-xs text-muted-foreground">List all environments</span>
          </div>
          <div className="flex items-start gap-2">
            <code className="text-xs bg-muted px-2 py-1 rounded flex-1">
              orchestrate env add -n &lt;name&gt; -u &lt;url&gt; --type &lt;type&gt;
            </code>
            <span className="text-xs text-muted-foreground">Add environment</span>
          </div>
          <div className="flex items-start gap-2">
            <code className="text-xs bg-muted px-2 py-1 rounded flex-1">
              orchestrate env activate &lt;name&gt; --api-key &lt;key&gt;
            </code>
            <span className="text-xs text-muted-foreground">Activate environment</span>
          </div>
        </CardContent>
      </Card>

      {/* Active Instance Banner */}
      {activeInstanceId && instances.length > 0 && (
        <Card className="bg-primary/5 border-primary/20">
          <CardContent className="py-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded bg-primary/10">
                  <Wifi className="h-4 w-4 text-primary" />
                </div>
                <div>
                  <p className="text-sm font-medium">
                    Connected to:{" "}
                    <span className="text-primary">
                      {instances.find((i) => i.id === activeInstanceId)?.name}
                    </span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Environment:{" "}
                    {instances.find((i) => i.id === activeInstanceId)?.activeEnvironment}
                  </p>
                </div>
              </div>
              <Badge className="bg-green-500/10 text-green-600 border-green-200">
                <span className="w-1.5 h-1.5 rounded-full bg-green-500 mr-1.5 animate-pulse" />
                Active
              </Badge>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Instances Grid */}
      {instances.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Server className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Instances Configured</h3>
            <p className="text-muted-foreground text-center mb-4 max-w-md">
              Connect to an IBM watsonx Orchestrate instance to start managing
              your agents, tools, and toolkits from this dashboard.
            </p>
            <Link href="/dashboard/instances/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Your First Instance
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {instances.map((instance) => (
            <InstanceCard
              key={instance.id}
              instance={instance}
              isActive={activeInstanceId === instance.id}
            />
          ))}
        </div>
      )}

      {/* Help Section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">About Instances & Environments</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground space-y-2">
          <p>
            <strong>Instance:</strong> A connection profile for an Orchestrate deployment. 
            You can have multiple instances (e.g., different IBM Cloud accounts, local dev server).
          </p>
          <p>
            <strong>Environment:</strong> Each instance can have multiple environments. 
            The &quot;local&quot; environment is always available and refers to the Developer Edition server.
            You can add remote environments for staging, production, etc.
          </p>
          <p>
            <strong>Tip:</strong> Use the CLI command <code className="bg-muted px-1 rounded">orchestrate env list</code> to 
            see environments matching this view.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
