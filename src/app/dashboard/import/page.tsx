"use client";

import { useState, useMemo } from "react";
import {
  Download,
  CheckCircle,
  XCircle,
  Clock,
  Bot,
  Wrench,
  Package,
  Link2,
  Search,
  Filter,
  Trash2,
  ChevronDown,
  ChevronRight,
  Server,
  FolderGit2,
  Calendar,
  Activity,
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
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
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useImportStore, type ImportActivity, type ImportSession } from "@/lib/store";

const typeIcons: Record<ImportActivity['componentType'], React.ReactNode> = {
  agent: <Bot className="h-4 w-4" />,
  tool: <Wrench className="h-4 w-4" />,
  toolkit: <Package className="h-4 w-4" />,
  connection: <Link2 className="h-4 w-4" />,
};

const typeColors: Record<ImportActivity['componentType'], string> = {
  agent: "text-blue-500",
  tool: "text-green-500",
  toolkit: "text-purple-500",
  connection: "text-orange-500",
};

const statusConfig: Record<ImportActivity['status'], { icon: React.ReactNode; color: string; label: string }> = {
  success: {
    icon: <CheckCircle className="h-4 w-4" />,
    color: "text-green-500",
    label: "Success",
  },
  error: {
    icon: <XCircle className="h-4 w-4" />,
    color: "text-red-500",
    label: "Failed",
  },
  pending: {
    icon: <Clock className="h-4 w-4" />,
    color: "text-yellow-500",
    label: "Pending",
  },
};

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString();
}

function formatDateTime(dateString: string): string {
  return new Date(dateString).toLocaleString();
}

function SessionCard({ session }: { session: ImportSession }) {
  const [expanded, setExpanded] = useState(false);
  const { getActivitiesBySession } = useImportStore();
  const activities = getActivitiesBySession(session.id);

  const successRate = session.totalComponents > 0
    ? Math.round((session.successCount / session.totalComponents) * 100)
    : 0;

  return (
    <Card className="mb-4">
      <Collapsible open={expanded} onOpenChange={setExpanded}>
        <CollapsibleTrigger asChild>
          <CardHeader className="cursor-pointer hover:bg-muted/50 transition-colors">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-primary/10">
                  <Download className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-base flex items-center gap-2">
                    Import Session
                    <Badge variant="outline" className="font-normal">
                      {session.totalComponents} components
                    </Badge>
                  </CardTitle>
                  <CardDescription className="flex items-center gap-2 mt-1">
                    <Server className="h-3 w-3" />
                    {session.instanceName}
                    <span className="text-muted-foreground">•</span>
                    <Calendar className="h-3 w-3" />
                    {formatRelativeTime(session.startedAt)}
                  </CardDescription>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  <Badge
                    variant={session.successCount > 0 ? "default" : "secondary"}
                    className="bg-green-500/10 text-green-600 border-green-200"
                  >
                    <CheckCircle className="h-3 w-3 mr-1" />
                    {session.successCount}
                  </Badge>
                  {session.errorCount > 0 && (
                    <Badge
                      variant="destructive"
                      className="bg-red-500/10 text-red-600 border-red-200"
                    >
                      <XCircle className="h-3 w-3 mr-1" />
                      {session.errorCount}
                    </Badge>
                  )}
                </div>
                <div className="text-sm text-muted-foreground">
                  {successRate}% success
                </div>
                {expanded ? (
                  <ChevronDown className="h-5 w-5 text-muted-foreground" />
                ) : (
                  <ChevronRight className="h-5 w-5 text-muted-foreground" />
                )}
              </div>
            </div>
          </CardHeader>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <CardContent className="pt-0">
            <div className="border rounded-lg overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[100px]">Status</TableHead>
                    <TableHead>Component</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Repository</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead className="text-right">Details</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activities.map((activity) => (
                    <ActivityRow key={activity.id} activity={activity} />
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}

function ActivityRow({ activity }: { activity: ImportActivity }) {
  const status = statusConfig[activity.status];

  return (
    <TableRow>
      <TableCell>
        <div className={`flex items-center gap-2 ${status.color}`}>
          {status.icon}
          <span className="text-sm">{status.label}</span>
        </div>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <span className={typeColors[activity.componentType]}>
            {typeIcons[activity.componentType]}
          </span>
          <span className="font-medium">{activity.componentName}</span>
        </div>
      </TableCell>
      <TableCell>
        <Badge variant="outline" className="capitalize">
          {activity.componentType}
        </Badge>
      </TableCell>
      <TableCell>
        <div className="flex items-center gap-1 text-sm text-muted-foreground">
          <FolderGit2 className="h-3 w-3" />
          {activity.repositoryName}
        </div>
      </TableCell>
      <TableCell className="text-sm text-muted-foreground">
        {formatRelativeTime(activity.timestamp)}
      </TableCell>
      <TableCell className="text-right">
        {activity.error ? (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" className="text-red-500">
                  <AlertCircle className="h-4 w-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-[300px]">
                <p className="text-sm">{activity.error}</p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : activity.message ? (
          <span className="text-sm text-muted-foreground">{activity.message}</span>
        ) : null}
      </TableCell>
    </TableRow>
  );
}

export default function ImportHistoryPage() {
  const {
    activities,
    sessions,
    clearHistory,
    removeOldActivities,
  } = useImportStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"sessions" | "activities">("sessions");

  // Stats
  const stats = useMemo(() => {
    const total = activities.length;
    const successful = activities.filter((a) => a.status === "success").length;
    const failed = activities.filter((a) => a.status === "error").length;
    const pending = activities.filter((a) => a.status === "pending").length;
    
    // Count by type
    const byType = {
      agent: activities.filter((a) => a.componentType === "agent").length,
      tool: activities.filter((a) => a.componentType === "tool").length,
      toolkit: activities.filter((a) => a.componentType === "toolkit").length,
      connection: activities.filter((a) => a.componentType === "connection").length,
    };

    // Recent imports (last 24h)
    const dayAgo = new Date();
    dayAgo.setDate(dayAgo.getDate() - 1);
    const recentCount = activities.filter(
      (a) => new Date(a.timestamp) > dayAgo
    ).length;

    return { total, successful, failed, pending, byType, recentCount };
  }, [activities]);

  // Filtered activities
  const filteredActivities = useMemo(() => {
    return activities.filter((activity) => {
      // Search filter
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        const matchesSearch =
          activity.componentName.toLowerCase().includes(query) ||
          activity.repositoryName.toLowerCase().includes(query) ||
          activity.instanceName.toLowerCase().includes(query);
        if (!matchesSearch) return false;
      }

      // Type filter
      if (typeFilter !== "all" && activity.componentType !== typeFilter) {
        return false;
      }

      // Status filter
      if (statusFilter !== "all" && activity.status !== statusFilter) {
        return false;
      }

      return true;
    });
  }, [activities, searchQuery, typeFilter, statusFilter]);

  // Filtered sessions
  const filteredSessions = useMemo(() => {
    if (!searchQuery && typeFilter === "all" && statusFilter === "all") {
      return sessions;
    }
    
    // Filter sessions that have matching activities
    const matchingActivityIds = new Set(filteredActivities.map((a) => a.id));
    return sessions.filter((session) =>
      session.activities.some((id) => matchingActivityIds.has(id))
    );
  }, [sessions, filteredActivities, searchQuery, typeFilter, statusFilter]);

  return (
    <div className="flex flex-col gap-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Import History</h1>
          <p className="text-muted-foreground mt-1">
            Track and monitor all import activities
          </p>
        </div>
        <div className="flex items-center gap-2">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="outline" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Clear Old
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear Old Import History</AlertDialogTitle>
                <AlertDialogDescription>
                  This will remove import records older than 30 days. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={() => removeOldActivities(30)}>
                  Clear Old Records
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
          
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive" size="sm">
                <Trash2 className="h-4 w-4 mr-2" />
                Clear All
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Clear All Import History</AlertDialogTitle>
                <AlertDialogDescription>
                  This will permanently delete all import history. This action cannot be undone.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={clearHistory}
                  className="bg-destructive text-destructive-foreground"
                >
                  Clear All
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Imports</CardTitle>
            <Activity className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{stats.total}</div>
            <p className="text-xs text-muted-foreground">
              {stats.recentCount} in last 24h
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Successful</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{stats.successful}</div>
            <p className="text-xs text-muted-foreground">
              {stats.total > 0 ? Math.round((stats.successful / stats.total) * 100) : 0}% success rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-red-600">{stats.failed}</div>
            <p className="text-xs text-muted-foreground">
              {stats.pending > 0 && `${stats.pending} pending`}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">By Type</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="flex gap-3 text-sm">
              <span className="text-blue-500">{stats.byType.agent} Agents</span>
              <span className="text-green-500">{stats.byType.tool} Tools</span>
            </div>
            <div className="flex gap-3 text-sm mt-1">
              <span className="text-purple-500">{stats.byType.toolkit} Toolkits</span>
              <span className="text-orange-500">{stats.byType.connection} Conn</span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by component, repository, or instance..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>

            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-[150px]">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="agent">Agents</SelectItem>
                <SelectItem value="tool">Tools</SelectItem>
                <SelectItem value="toolkit">Toolkits</SelectItem>
                <SelectItem value="connection">Connections</SelectItem>
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="success">Success</SelectItem>
                <SelectItem value="error">Failed</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center border rounded-lg">
              <Button
                variant={viewMode === "sessions" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("sessions")}
                className="rounded-r-none"
              >
                Sessions
              </Button>
              <Button
                variant={viewMode === "activities" ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setViewMode("activities")}
                className="rounded-l-none"
              >
                Activities
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Content */}
      {activities.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-16">
            <Download className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Import History</h3>
            <p className="text-muted-foreground text-center max-w-md">
              Import activities will appear here once you import components from your
              repositories. Go to Repositories to add a local ADK project and start importing.
            </p>
            <Button className="mt-4" variant="outline" asChild>
              <a href="/dashboard/repositories">
                <FolderGit2 className="h-4 w-4 mr-2" />
                Go to Repositories
              </a>
            </Button>
          </CardContent>
        </Card>
      ) : viewMode === "sessions" ? (
        <div>
          {filteredSessions.length === 0 ? (
            <Card>
              <CardContent className="py-8 text-center text-muted-foreground">
                No sessions match your filters
              </CardContent>
            </Card>
          ) : (
            filteredSessions.map((session) => (
              <SessionCard key={session.id} session={session} />
            ))
          )}
        </div>
      ) : (
        <Card>
          <CardContent className="pt-6">
            {filteredActivities.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                No activities match your filters
              </div>
            ) : (
              <div className="border rounded-lg overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-[100px]">Status</TableHead>
                      <TableHead>Component</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Repository</TableHead>
                      <TableHead>Instance</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredActivities.map((activity) => (
                      <TableRow key={activity.id}>
                        <TableCell>
                          <div
                            className={`flex items-center gap-2 ${statusConfig[activity.status].color}`}
                          >
                            {statusConfig[activity.status].icon}
                            <span className="text-sm">
                              {statusConfig[activity.status].label}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className={typeColors[activity.componentType]}>
                              {typeIcons[activity.componentType]}
                            </span>
                            <span className="font-medium">
                              {activity.componentName}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {activity.componentType}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <FolderGit2 className="h-3 w-3" />
                            {activity.repositoryName}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Server className="h-3 w-3" />
                            {activity.instanceName}
                          </div>
                        </TableCell>
                        <TableCell>
                          <TooltipProvider>
                            <Tooltip>
                              <TooltipTrigger className="text-sm text-muted-foreground">
                                {formatRelativeTime(activity.timestamp)}
                              </TooltipTrigger>
                              <TooltipContent>
                                {formatDateTime(activity.timestamp)}
                              </TooltipContent>
                            </Tooltip>
                          </TooltipProvider>
                        </TableCell>
                        <TableCell className="text-right">
                          {activity.error ? (
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="text-red-500"
                                  >
                                    <AlertCircle className="h-4 w-4" />
                                  </Button>
                                </TooltipTrigger>
                                <TooltipContent
                                  side="left"
                                  className="max-w-[300px]"
                                >
                                  <p className="text-sm">{activity.error}</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          ) : activity.message ? (
                            <span className="text-sm text-muted-foreground">
                              {activity.message}
                            </span>
                          ) : null}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
