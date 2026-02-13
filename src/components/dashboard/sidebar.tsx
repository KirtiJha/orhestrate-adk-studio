'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import {
  LayoutDashboard,
  Bot,
  Wrench,
  Package,
  Link2,
  GitBranch,
  Download,
  Settings,
  ChevronLeft,
  Globe,
  BookOpen,
  Brain,
  Radio,
  Info,
  MessageSquare,
  ArrowLeftRight,
  Activity,
  Workflow,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useDashboardStore } from '@/lib/store';

const navigation = [
  {
    title: 'Overview',
    items: [
      { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
      { name: 'Environments', href: '/dashboard/environments', icon: Globe },
      { name: 'Chat', href: '/dashboard/chat', icon: MessageSquare },
    ],
  },
  {
    title: 'Components',
    items: [
      { name: 'Agents', href: '/dashboard/agents', icon: Bot },
      { name: 'Tools', href: '/dashboard/tools', icon: Wrench },
      { name: 'Toolkits', href: '/dashboard/toolkits', icon: Package },
      { name: 'Flows', href: '/dashboard/flows', icon: Workflow },
      { name: 'Connections', href: '/dashboard/connections', icon: Link2 },
      { name: 'Knowledge Bases', href: '/dashboard/knowledge-bases', icon: BookOpen },
      { name: 'Models', href: '/dashboard/models', icon: Brain },
      { name: 'Channels', href: '/dashboard/channels', icon: Radio },
    ],
  },
  {
    title: 'Integration',
    items: [
      { name: 'Repositories', href: '/dashboard/repositories', icon: GitBranch },
      { name: 'Transfer', href: '/dashboard/transfer', icon: ArrowLeftRight },
      { name: 'Import History', href: '/dashboard/import', icon: Download },
    ],
  },
  {
    title: 'Monitoring',
    items: [
      { name: 'Observability', href: '/dashboard/observability', icon: Activity },
    ],
  },
  {
    title: 'Help',
    items: [
      { name: 'About', href: '/dashboard/about', icon: Info },
    ],
  },
];

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarOpen, toggleSidebar } = useDashboardStore();

  return (
    <TooltipProvider delayDuration={0}>
      <aside
        className={cn(
          'relative flex flex-col border-r bg-background transition-all duration-300',
          sidebarOpen ? 'w-64' : 'w-16'
        )}
      >
        {/* Header */}
        <div className="flex h-16 items-center justify-between px-4 border-b">
          {sidebarOpen && (
            <Link href="/dashboard" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Package className="h-4 w-4" />
              </div>
              <span className="font-semibold text-sm">ADK Studio</span>
            </Link>
          )}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleSidebar}
            className={cn(!sidebarOpen && 'mx-auto')}
          >
            <ChevronLeft
              className={cn(
                'h-4 w-4 transition-transform',
                !sidebarOpen && 'rotate-180'
              )}
            />
          </Button>
        </div>

        {/* Navigation */}
        <ScrollArea className="flex-1 py-4">
          <nav className="space-y-6 px-2">
            {navigation.map((section) => (
              <div key={section.title}>
                {sidebarOpen && (
                  <h4 className="mb-2 px-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    {section.title}
                  </h4>
                )}
                <div className="space-y-1">
                  {section.items.map((item) => {
                    const isActive = pathname === item.href;
                    const Icon = item.icon;

                    const linkContent = (
                      <Link
                        href={item.href}
                        className={cn(
                          'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                          isActive
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground',
                          !sidebarOpen && 'justify-center px-2'
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        {sidebarOpen && <span>{item.name}</span>}
                      </Link>
                    );

                    if (!sidebarOpen) {
                      return (
                        <Tooltip key={item.name}>
                          <TooltipTrigger asChild>{linkContent}</TooltipTrigger>
                          <TooltipContent side="right">
                            {item.name}
                          </TooltipContent>
                        </Tooltip>
                      );
                    }

                    return <div key={item.name}>{linkContent}</div>;
                  })}
                </div>
              </div>
            ))}
          </nav>
        </ScrollArea>

        {/* Footer */}
        <Separator />
        <div className="p-2">
          {sidebarOpen ? (
            <Link
              href="/dashboard/settings"
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                pathname === '/dashboard/settings'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              <Settings className="h-4 w-4" />
              <span>Settings</span>
            </Link>
          ) : (
            <Tooltip>
              <TooltipTrigger asChild>
                <Link
                  href="/dashboard/settings"
                  className={cn(
                    'flex items-center justify-center rounded-lg px-2 py-2 text-sm transition-colors',
                    pathname === '/dashboard/settings'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                  )}
                >
                  <Settings className="h-4 w-4" />
                </Link>
              </TooltipTrigger>
              <TooltipContent side="right">Settings</TooltipContent>
            </Tooltip>
          )}
        </div>
      </aside>
    </TooltipProvider>
  );
}
