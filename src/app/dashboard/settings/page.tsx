'use client';

import { useEffect, useState, useCallback } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Save,
  RefreshCw,
  Info,
  ExternalLink,
  RotateCcw,
  Activity,
  ArrowLeftRight,
  Shield,
  Sparkles,
  Server,
  Play,
  Square,
  Loader2,
  CheckCircle2,
  XCircle,
  Eye,
  EyeOff,
  AlertTriangle,
} from 'lucide-react';
import { useTheme } from 'next-themes';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { toast } from 'sonner';
import { useAppSettingsStore } from '@/lib/store';
import { useDeveloperEditionStore } from '@/lib/store/developer-edition-store';
import { isElectron, getElectronAPI } from '@/types/electron';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, resetSettings } = useAppSettingsStore();
  const { 
    config, 
    updateConfig, 
    serverStatus, 
    setServerStatus, 
    lastError,
    setLastError,
    isConfigured,
  } = useDeveloperEditionStore();
  
  // Local state for password visibility
  const [showApiKey, setShowApiKey] = useState(false);
  const [showEntitlementKey, setShowEntitlementKey] = useState(false);
  const [cliAvailable, setCLIAvailable] = useState<boolean | null>(null);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);

  const handleResetSettings = () => {
    resetSettings();
    toast.success('Settings reset to defaults');
  };

  // Check CLI availability and server status on mount (Electron only)
  const checkServerStatus = useCallback(async () => {
    const api = getElectronAPI();
    if (!api) return;
    
    setIsCheckingStatus(true);
    try {
      // Check CLI
      const cliResult = await api.developerEdition.checkCLI();
      setCLIAvailable(cliResult.available);
      
      // Check server status
      const status = await api.developerEdition.getStatus();
      setServerStatus(status.status);
    } catch (err) {
      console.error('Error checking server status:', err);
    } finally {
      setIsCheckingStatus(false);
    }
  }, [setServerStatus]);

  useEffect(() => {
    checkServerStatus();
  }, [checkServerStatus]);

  // Track startup elapsed time
  const [startupElapsed, setStartupElapsed] = useState(0);
  
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (serverStatus === 'starting') {
      setStartupElapsed(0);
      interval = setInterval(() => {
        setStartupElapsed(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [serverStatus]);

  // Start Developer Edition server
  const handleStartServer = async () => {
    const api = getElectronAPI();
    if (!api) {
      toast.error('Server management is only available in the desktop app');
      return;
    }
    
    if (!isConfigured()) {
      toast.error('Please configure all required credentials first');
      return;
    }
    
    setServerStatus('starting');
    setLastError(null);
    toast.info('Starting Developer Edition server... This may take 2-3 minutes.');
    
    try {
      const result = await api.developerEdition.start({
        woInstance: config.woInstance,
        woApiKey: config.woApiKey,
        woEntitlementKey: config.woEntitlementKey,
        woSource: config.woSource,
        woSkipLogin: config.woSkipLogin,
      });
      
      if (result.success) {
        setServerStatus('running');
        toast.success(result.message || 'Developer Edition server started');
      } else {
        setServerStatus('error');
        setLastError(result.error || 'Failed to start server');
        toast.error(result.error || 'Failed to start server');
      }
    } catch (err) {
      setServerStatus('error');
      const errorMsg = err instanceof Error ? err.message : 'Unknown error';
      setLastError(errorMsg);
      toast.error(`Failed to start server: ${errorMsg}`);
    }
  };

  // Stop Developer Edition server
  const handleStopServer = async () => {
    const api = getElectronAPI();
    if (!api) return;
    
    setServerStatus('stopping');
    
    try {
      const result = await api.developerEdition.stop();
      
      if (result.success) {
        setServerStatus('stopped');
        toast.success('Developer Edition server stopped');
      } else {
        setServerStatus('error');
        toast.error(result.error || 'Failed to stop server');
      }
    } catch (err) {
      setServerStatus('error');
      toast.error('Failed to stop server');
    }
  };

  // Auto-save on settings change
  useEffect(() => {
    // Settings are auto-persisted by zustand
  }, [settings]);

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-2">
            Configure your dashboard preferences
          </p>
        </div>
        <Button variant="outline" onClick={handleResetSettings}>
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset to Defaults
        </Button>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5" />
            Appearance
          </CardTitle>
          <CardDescription>
            Customize the look and feel of the dashboard
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Theme</Label>
              <p className="text-sm text-muted-foreground">
                Select your preferred color theme
              </p>
            </div>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Select theme" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">
                  <div className="flex items-center gap-2">
                    <Sun className="h-4 w-4" />
                    Light
                  </div>
                </SelectItem>
                <SelectItem value="dark">
                  <div className="flex items-center gap-2">
                    <Moon className="h-4 w-4" />
                    Dark
                  </div>
                </SelectItem>
                <SelectItem value="system">
                  <div className="flex items-center gap-2">
                    <Monitor className="h-4 w-4" />
                    System
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Compact mode</Label>
              <p className="text-sm text-muted-foreground">
                Use smaller spacing and font sizes
              </p>
            </div>
            <Switch 
              checked={settings.compactMode} 
              onCheckedChange={(checked) => updateSettings({ compactMode: checked })} 
            />
          </div>
        </CardContent>
      </Card>

      {/* Developer Edition Server */}
      {isElectron() && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Server className="h-5 w-5" />
                  Developer Edition
                </CardTitle>
                <CardDescription>
                  Configure and manage the watsonx Orchestrate Developer Edition server
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                {isCheckingStatus ? (
                  <Badge variant="outline" className="gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Checking...
                  </Badge>
                ) : serverStatus === 'running' ? (
                  <Badge variant="default" className="gap-1 bg-green-600">
                    <CheckCircle2 className="h-3 w-3" />
                    Running
                  </Badge>
                ) : serverStatus === 'starting' ? (
                  <Badge variant="secondary" className="gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Starting...
                  </Badge>
                ) : serverStatus === 'stopping' ? (
                  <Badge variant="secondary" className="gap-1">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Stopping...
                  </Badge>
                ) : serverStatus === 'error' ? (
                  <Badge variant="destructive" className="gap-1">
                    <XCircle className="h-3 w-3" />
                    Error
                  </Badge>
                ) : (
                  <Badge variant="outline" className="gap-1">
                    <Square className="h-3 w-3" />
                    Stopped
                  </Badge>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* CLI Warning */}
            {cliAvailable === false && (
              <Alert variant="destructive">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  The <code>orchestrate</code> CLI is not installed or not in PATH. 
                  Please install the watsonx Orchestrate ADK first.
                </AlertDescription>
              </Alert>
            )}

            {/* Last Error */}
            {lastError && (
              <Alert variant="destructive">
                <XCircle className="h-4 w-4" />
                <AlertDescription>{lastError}</AlertDescription>
              </Alert>
            )}

            {/* Instance URL */}
            <div className="space-y-2">
              <Label htmlFor="woInstance">Instance URL</Label>
              <Input
                id="woInstance"
                placeholder="https://api.cio.watson-orchestrate.ibm.com/instances/..."
                value={config.woInstance}
                onChange={(e) => updateConfig({ woInstance: e.target.value })}
              />
              <p className="text-xs text-muted-foreground">
                Your watsonx Orchestrate instance URL (WO_INSTANCE)
              </p>
            </div>

            <Separator />

            {/* API Key */}
            <div className="space-y-2">
              <Label htmlFor="woApiKey">API Key</Label>
              <div className="relative">
                <Input
                  id="woApiKey"
                  type={showApiKey ? 'text' : 'password'}
                  placeholder="Enter your API key"
                  value={config.woApiKey}
                  onChange={(e) => updateConfig({ woApiKey: e.target.value })}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowApiKey(!showApiKey)}
                >
                  {showApiKey ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Your watsonx Orchestrate API key (WO_API_KEY)
              </p>
            </div>

            <Separator />

            {/* Entitlement Key */}
            <div className="space-y-2">
              <Label htmlFor="woEntitlementKey">Entitlement Key</Label>
              <div className="relative">
                <Input
                  id="woEntitlementKey"
                  type={showEntitlementKey ? 'text' : 'password'}
                  placeholder="Enter your entitlement key"
                  value={config.woEntitlementKey}
                  onChange={(e) => updateConfig({ woEntitlementKey: e.target.value })}
                  className="pr-10"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                  onClick={() => setShowEntitlementKey(!showEntitlementKey)}
                >
                  {showEntitlementKey ? (
                    <EyeOff className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <Eye className="h-4 w-4 text-muted-foreground" />
                  )}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                IBM Container Registry entitlement key (WO_ENTITLEMENT_KEY)
              </p>
            </div>

            <Separator />

            {/* Source */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Authentication Source</Label>
                <p className="text-sm text-muted-foreground">
                  How you authenticate with IBM
                </p>
              </div>
              <Select 
                value={config.woSource} 
                onValueChange={(value: 'myibm' | 'passport' | 'techzone') => 
                  updateConfig({ woSource: value })
                }
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="Source" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="myibm">My IBM</SelectItem>
                  <SelectItem value="passport">Passport</SelectItem>
                  <SelectItem value="techzone">TechZone</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Separator />

            {/* Auto-start */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Auto-start on local switch</Label>
                <p className="text-sm text-muted-foreground">
                  Automatically start server when switching to local environment
                </p>
              </div>
              <Switch 
                checked={config.autoStartOnLocalSwitch} 
                onCheckedChange={(checked) => updateConfig({ autoStartOnLocalSwitch: checked })} 
              />
            </div>

            <Separator />

            {/* Server Controls */}
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Server Control</Label>
                <p className="text-sm text-muted-foreground">
                  Start or stop the Developer Edition server (port 4321)
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={checkServerStatus}
                  disabled={isCheckingStatus}
                >
                  <RefreshCw className={`h-4 w-4 mr-2 ${isCheckingStatus ? 'animate-spin' : ''}`} />
                  Refresh
                </Button>
                {(serverStatus === 'running' || serverStatus === 'stopping') ? (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleStopServer}
                    disabled={serverStatus === 'stopping'}
                  >
                    {serverStatus === 'stopping' ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Square className="h-4 w-4 mr-2" />
                    )}
                    {serverStatus === 'stopping' ? 'Stopping...' : 'Stop Server'}
                  </Button>
                ) : (
                  <Button
                    variant="default"
                    size="sm"
                    onClick={handleStartServer}
                    disabled={
                      serverStatus === 'starting' || 
                      !isConfigured() || 
                      cliAvailable === false
                    }
                  >
                    {serverStatus === 'starting' ? (
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    ) : (
                      <Play className="h-4 w-4 mr-2" />
                    )}
                    {serverStatus === 'starting' 
                      ? `Starting... ${Math.floor(startupElapsed / 60)}:${(startupElapsed % 60).toString().padStart(2, '0')}`
                      : 'Start Server'}
                  </Button>
                )}
              </div>
            </div>
            
            {/* Starting progress info */}
            {serverStatus === 'starting' && (
              <Alert className="mt-4">
                <Loader2 className="h-4 w-4 animate-spin" />
                <AlertDescription>
                  <span className="font-medium">Starting Developer Edition server...</span>
                  <br />
                  <span className="text-sm text-muted-foreground">
                    This typically takes 2-3 minutes. Please wait...
                    {startupElapsed > 30 && " (Pulling container images if needed)"}
                  </span>
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Data & Sync */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5" />
            Data & Sync
          </CardTitle>
          <CardDescription>
            Control how data is fetched and updated
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Auto-refresh</Label>
              <p className="text-sm text-muted-foreground">
                Automatically refresh data from Orchestrate
              </p>
            </div>
            <Switch 
              checked={settings.autoRefreshEnabled} 
              onCheckedChange={(checked) => updateSettings({ autoRefreshEnabled: checked })} 
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Refresh interval</Label>
              <p className="text-sm text-muted-foreground">
                How often to refresh data
              </p>
            </div>
            <Select
              value={settings.autoRefreshInterval.toString()}
              onValueChange={(value) => updateSettings({ autoRefreshInterval: parseInt(value) })}
              disabled={!settings.autoRefreshEnabled}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Interval" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="30">30 seconds</SelectItem>
                <SelectItem value="60">1 minute</SelectItem>
                <SelectItem value="120">2 minutes</SelectItem>
                <SelectItem value="300">5 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Transfer Settings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ArrowLeftRight className="h-5 w-5" />
            Transfer
          </CardTitle>
          <CardDescription>
            Settings for environment transfers
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Validate before transfer</Label>
              <p className="text-sm text-muted-foreground">
                Always run validation before transferring components
              </p>
            </div>
            <Switch 
              checked={settings.defaultTransferValidation} 
              onCheckedChange={(checked) => updateSettings({ defaultTransferValidation: checked })} 
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Keep transfer history</Label>
              <p className="text-sm text-muted-foreground">
                Save transfer history for audit purposes
              </p>
            </div>
            <Switch 
              checked={settings.keepTransferHistory} 
              onCheckedChange={(checked) => updateSettings({ keepTransferHistory: checked })} 
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Max history items</Label>
              <p className="text-sm text-muted-foreground">
                Maximum transfer sessions to keep
              </p>
            </div>
            <Select
              value={settings.maxTransferHistoryItems.toString()}
              onValueChange={(value) => updateSettings({ maxTransferHistoryItems: parseInt(value) })}
              disabled={!settings.keepTransferHistory}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Max items" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="25">25 items</SelectItem>
                <SelectItem value="50">50 items</SelectItem>
                <SelectItem value="100">100 items</SelectItem>
                <SelectItem value="200">200 items</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Activity & Logging */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Activity className="h-5 w-5" />
            Activity & Logging
          </CardTitle>
          <CardDescription>
            Control activity tracking and logs
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Enable activity log</Label>
              <p className="text-sm text-muted-foreground">
                Track imports, transfers, and other operations
              </p>
            </div>
            <Switch 
              checked={settings.activityLogEnabled} 
              onCheckedChange={(checked) => updateSettings({ activityLogEnabled: checked })} 
            />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Max activity items</Label>
              <p className="text-sm text-muted-foreground">
                Maximum activity entries to keep
              </p>
            </div>
            <Select
              value={settings.maxActivityLogItems.toString()}
              onValueChange={(value) => updateSettings({ maxActivityLogItems: parseInt(value) })}
              disabled={!settings.activityLogEnabled}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Max items" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="50">50 items</SelectItem>
                <SelectItem value="100">100 items</SelectItem>
                <SelectItem value="200">200 items</SelectItem>
                <SelectItem value="500">500 items</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Behavior */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            Safety & Behavior
          </CardTitle>
          <CardDescription>
            Control confirmations and safety features
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Confirm destructive actions</Label>
              <p className="text-sm text-muted-foreground">
                Show confirmation before deleting or undeploying
              </p>
            </div>
            <Switch 
              checked={settings.confirmDestructiveActions} 
              onCheckedChange={(checked) => updateSettings({ confirmDestructiveActions: checked })} 
            />
          </div>
        </CardContent>
      </Card>

      {/* About */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Info className="h-5 w-5" />
            About
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium">Orchestrate ADK Studio</p>
              <p className="text-sm text-muted-foreground">Version 1.0.0</p>
            </div>
          </div>

          <Separator />

          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              Unified dashboard for IBM watsonx Orchestrate—build, import, and 
              transfer agents and tools across environments.
            </p>
            <div className="flex gap-4 pt-2">
              <Button variant="link" className="h-auto p-0" asChild>
                <a
                  href="https://www.ibm.com/docs/en/watsonx/watson-orchestrate"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  Documentation
                </a>
              </Button>
              <Button variant="link" className="h-auto p-0" asChild>
                <a
                  href="https://github.com/IBM/watson-orchestrate-developer-toolkit"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  ADK GitHub
                </a>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Auto-save indicator */}
      <div className="flex justify-center text-sm text-muted-foreground">
        <Save className="mr-2 h-4 w-4" />
        Settings are saved automatically
      </div>
    </div>
  );
}
