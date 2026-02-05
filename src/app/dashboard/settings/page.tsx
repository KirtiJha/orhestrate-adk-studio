'use client';

import { useEffect } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { useAppSettingsStore } from '@/lib/store';

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { settings, updateSettings, resetSettings } = useAppSettingsStore();

  const handleResetSettings = () => {
    resetSettings();
    toast.success('Settings reset to defaults');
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
