'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { formatDistanceToNow } from 'date-fns';
import {
  History,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  Download,
  Upload,
  RefreshCw,
  Plus,
  Link,
  Unlink,
  Wrench,
  Blocks,
  Bot,
  Brain,
  Server,
  Database,
  GitBranch,
  ChevronDown,
  ChevronUp,
  Filter,
  X,
  ArrowLeftRight,
  Workflow,
} from 'lucide-react';
import { useActivityStore, Activity, ActivityType, ComponentType, ActivityStatus } from '@/lib/store/activity-store';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '@/components/ui/dropdown-menu';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { cn } from '@/lib/utils';

// Icons for activity types
const activityTypeIcons: Record<ActivityType, React.ElementType> = {
  create: Plus,
  delete: Trash2,
  deploy: Upload,
  undeploy: Download,
  import: Download,
  export: Upload,
  update: RefreshCw,
  scan: RefreshCw,
  connect: Link,
  disconnect: Unlink,
  transfer: ArrowLeftRight,
};

// Icons for component types
const componentTypeIcons: Record<ComponentType, React.ElementType> = {
  agent: Bot,
  tool: Wrench,
  flow: Workflow,
  toolkit: Blocks,
  connection: Link,
  'knowledge-base': Brain,
  model: Server,
  repository: GitBranch,
  environment: Database,
};

// Colors for status
const statusColors: Record<ActivityStatus, string> = {
  success: 'text-green-500',
  error: 'text-red-500',
  pending: 'text-yellow-500',
};

// Activity type labels
const activityTypeLabels: Record<ActivityType, string> = {
  create: 'Created',
  delete: 'Deleted',
  deploy: 'Deployed',
  undeploy: 'Undeployed',
  import: 'Imported',
  export: 'Exported',
  update: 'Updated',
  scan: 'Scanned',
  connect: 'Connected',
  disconnect: 'Disconnected',
  transfer: 'Transferred',
};

interface ActivityItemProps {
  activity: Activity;
  expanded?: boolean;
  onToggle?: () => void;
}

function ActivityItem({ activity, expanded, onToggle }: ActivityItemProps) {
  const TypeIcon = activityTypeIcons[activity.type];
  const ComponentIcon = componentTypeIcons[activity.componentType];
  const StatusIcon = activity.status === 'success' 
    ? CheckCircle2 
    : activity.status === 'error' 
    ? XCircle 
    : Clock;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="border-b border-border/50 last:border-0"
    >
      <div 
        className="flex items-start gap-3 p-3 hover:bg-muted/50 cursor-pointer transition-colors"
        onClick={onToggle}
      >
        {/* Status indicator */}
        <div className={cn('mt-0.5', statusColors[activity.status])}>
          <StatusIcon className="h-4 w-4" />
        </div>

        {/* Main content */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="gap-1 text-xs">
              <TypeIcon className="h-3 w-3" />
              {activityTypeLabels[activity.type]}
            </Badge>
            <Badge variant="secondary" className="gap-1 text-xs">
              <ComponentIcon className="h-3 w-3" />
              {activity.componentType}
            </Badge>
          </div>

          <p className="text-sm font-medium mt-1 truncate">
            {activity.componentName}
          </p>

          {activity.message && (
            <p className="text-xs text-muted-foreground mt-0.5">
              {activity.message}
            </p>
          )}

          {activity.error && (
            <p className="text-xs text-red-500 mt-0.5">
              {activity.error}
            </p>
          )}

          <p className="text-xs text-muted-foreground mt-1">
            {formatDistanceToNow(new Date(activity.timestamp), { addSuffix: true })}
            {activity.environment && ` • ${activity.environment}`}
          </p>
        </div>

        {/* Expand toggle */}
        {activity.details && Object.keys(activity.details).length > 0 && (
          <Button variant="ghost" size="icon" className="h-6 w-6 shrink-0">
            {expanded ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {expanded && activity.details && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 pt-0">
              <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                {JSON.stringify(activity.details, null, 2)}
              </pre>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

interface ActivityLogProps {
  maxHeight?: string;
  showHeader?: boolean;
}

export function ActivityLog({ maxHeight = '400px', showHeader = true }: ActivityLogProps) {
  const { activities, clearActivities } = useActivityStore();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<ActivityType | null>(null);
  const [statusFilter, setStatusFilter] = useState<ActivityStatus | null>(null);
  const [componentFilter, setComponentFilter] = useState<ComponentType | null>(null);

  const filteredActivities = activities.filter((a) => {
    if (typeFilter && a.type !== typeFilter) return false;
    if (statusFilter && a.status !== statusFilter) return false;
    if (componentFilter && a.componentType !== componentFilter) return false;
    return true;
  });

  const hasFilters = typeFilter || statusFilter || componentFilter;

  return (
    <div className="flex flex-col h-full">
      {showHeader && (
        <div className="flex items-center justify-between p-3 border-b shrink-0">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted-foreground" />
            <h3 className="font-medium text-sm">Activity Log</h3>
            <Badge variant="secondary" className="text-xs">
              {filteredActivities.length}
            </Badge>
          </div>

          <div className="flex items-center gap-1">
            {/* Filters */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className={cn('h-7 w-7', hasFilters && 'text-primary')}>
                  <Filter className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuLabel>Filter by Type</DropdownMenuLabel>
                {(Object.keys(activityTypeLabels) as ActivityType[]).map((type) => (
                  <DropdownMenuItem 
                    key={type}
                    onClick={() => setTypeFilter(typeFilter === type ? null : type)}
                    className={cn(typeFilter === type && 'bg-primary/10')}
                  >
                    {activityTypeLabels[type]}
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuLabel>Filter by Status</DropdownMenuLabel>
                <DropdownMenuItem 
                  onClick={() => setStatusFilter(statusFilter === 'success' ? null : 'success')}
                  className={cn(statusFilter === 'success' && 'bg-primary/10')}
                >
                  Success
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setStatusFilter(statusFilter === 'error' ? null : 'error')}
                  className={cn(statusFilter === 'error' && 'bg-primary/10')}
                >
                  Error
                </DropdownMenuItem>
                <DropdownMenuItem 
                  onClick={() => setStatusFilter(statusFilter === 'pending' ? null : 'pending')}
                  className={cn(statusFilter === 'pending' && 'bg-primary/10')}
                >
                  Pending
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Clear filters */}
            {hasFilters && (
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-7 w-7"
                onClick={() => {
                  setTypeFilter(null);
                  setStatusFilter(null);
                  setComponentFilter(null);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            )}

            {/* Clear all */}
            <Button 
              variant="ghost" 
              size="icon" 
              className="h-7 w-7 text-muted-foreground"
              onClick={clearActivities}
              disabled={activities.length === 0}
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      <ScrollArea style={{ height: maxHeight }}>
        {filteredActivities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-8 text-muted-foreground">
            <History className="h-8 w-8 mb-2 opacity-50" />
            <p className="text-sm">No activities yet</p>
            <p className="text-xs">Operations will appear here</p>
          </div>
        ) : (
          <AnimatePresence>
            {filteredActivities.map((activity) => (
              <ActivityItem
                key={activity.id}
                activity={activity}
                expanded={expandedId === activity.id}
                onToggle={() => setExpandedId(expandedId === activity.id ? null : activity.id)}
              />
            ))}
          </AnimatePresence>
        )}
      </ScrollArea>
    </div>
  );
}

// Activity Log Sheet (for sidebar trigger)
export function ActivityLogSheet() {
  const activities = useActivityStore((state) => state.activities);
  const markAllAsRead = useActivityStore((state) => state.markAllAsRead);
  const [isOpen, setIsOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  
  // Only calculate badge after mount to avoid hydration mismatch
  useEffect(() => {
    setMounted(true);
  }, []);
  
  // Calculate counts reactively from activities array
  const unreadCount = activities.filter(a => !a.isRead).length;
  const pendingCount = activities.filter(a => a.status === 'pending').length;
  
  // Determine badge: show pending (yellow) first, then unread (red)
  const badgeCount = pendingCount > 0 ? pendingCount : unreadCount;
  const badgeColor = pendingCount > 0 ? 'bg-yellow-500' : 'bg-red-500';

  // Mark all as read when sheet is opened
  const handleOpenChange = (open: boolean) => {
    setIsOpen(open);
    if (open) {
      // Small delay to let user see the activities before marking as read
      setTimeout(() => markAllAsRead(), 500);
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={handleOpenChange}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <History className="h-5 w-5" />
          {mounted && badgeCount > 0 && (
            <span className={cn(
              "absolute -top-1 -right-1 min-w-4 h-4 px-1 rounded-full text-[10px] font-bold flex items-center justify-center text-white",
              badgeColor
            )}>
              {badgeCount > 99 ? '99+' : badgeCount}
            </span>
          )}
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0">
        <SheetHeader className="p-4 border-b">
          <SheetTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Activity Log
          </SheetTitle>
        </SheetHeader>
        <ActivityLog maxHeight="calc(100vh - 80px)" showHeader={false} />
      </SheetContent>
    </Sheet>
  );
}

export default ActivityLog;
