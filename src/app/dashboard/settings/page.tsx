'use client';

import { useState } from 'react';
import {
  Moon,
  Sun,
  Monitor,
  Save,
  RefreshCw,
  Info,
  ExternalLink,
  Terminal,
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

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [refreshInterval, setRefreshInterval] = useState('30');
  const [showCLIHints, setShowCLIHints] = useState(true);
  const [confirmActions, setConfirmActions] = useState(true);

  const handleSaveSettings = () => {
    // TODO: Persist settings to localStorage or backend
    toast.success('Settings saved successfully');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-2">
          Configure your dashboard preferences
        </p>
      </div>

      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sun className="h-5 w-5" />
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
            <Switch checked={autoRefresh} onCheckedChange={setAutoRefresh} />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Refresh interval</Label>
              <p className="text-sm text-muted-foreground">
                How often to refresh data (in seconds)
              </p>
            </div>
            <Select
              value={refreshInterval}
              onValueChange={setRefreshInterval}
              disabled={!autoRefresh}
            >
              <SelectTrigger className="w-[140px]">
                <SelectValue placeholder="Interval" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="15">15 seconds</SelectItem>
                <SelectItem value="30">30 seconds</SelectItem>
                <SelectItem value="60">1 minute</SelectItem>
                <SelectItem value="300">5 minutes</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* CLI Integration */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Terminal className="h-5 w-5" />
            CLI Integration
          </CardTitle>
          <CardDescription>
            Settings related to Orchestrate CLI commands
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Show CLI hints</Label>
              <p className="text-sm text-muted-foreground">
                Display equivalent CLI commands on each page
              </p>
            </div>
            <Switch checked={showCLIHints} onCheckedChange={setShowCLIHints} />
          </div>

          <Separator />

          <div className="flex items-center justify-between">
            <div className="space-y-0.5">
              <Label>Confirm destructive actions</Label>
              <p className="text-sm text-muted-foreground">
                Show confirmation dialog before deleting items
              </p>
            </div>
            <Switch checked={confirmActions} onCheckedChange={setConfirmActions} />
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
              <p className="font-medium">Orchestrate ADK Dashboard</p>
              <p className="text-sm text-muted-foreground">Version 1.0.0</p>
            </div>
          </div>

          <Separator />

          <div className="space-y-2 text-sm">
            <p className="text-muted-foreground">
              A visual management interface for IBM watsonx Orchestrate ADK.
              Manage your agents, tools, toolkits, and connections without
              memorizing CLI commands.
            </p>
            <div className="flex gap-4 pt-2">
              <Button variant="link" className="h-auto p-0" asChild>
                <a
                  href="https://www.ibm.com/products/watsonx-orchestrate"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  Documentation
                </a>
              </Button>
              <Button variant="link" className="h-auto p-0" asChild>
                <a
                  href="https://github.com/ibm/watsonx-orchestrate"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <ExternalLink className="mr-1 h-3 w-3" />
                  GitHub
                </a>
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button onClick={handleSaveSettings}>
          <Save className="mr-2 h-4 w-4" />
          Save Settings
        </Button>
      </div>
    </div>
  );
}
