/**
 * Universal Chat Page
 * Allows users to select an agent and chat with it
 */

"use client";

import { useState, useEffect, useMemo } from "react";
import { Bot, MessageSquare, Search, Loader2, AlertCircle } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { AgentChat } from "@/components/dashboard/agent-chat";
import { useEnvironmentStore } from "@/lib/store";
import { cn } from "@/lib/utils";

interface Agent {
  id: string;
  name: string;
  displayName?: string;
  description?: string;
  kind?: string;
  style?: string;
  llm?: string; // Model name from API
  llmConfig?: {
    model?: string;
    temperature?: number;
    maxTokens?: number;
  };
}

export default function ChatPage() {
  const [agents, setAgents] = useState<Agent[]>([]);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);
  const [isLoadingAgents, setIsLoadingAgents] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { getActiveEnvironment } = useEnvironmentStore();
  const activeEnvironment = getActiveEnvironment();

  // Fetch agents when environment changes
  useEffect(() => {
    if (!activeEnvironment) {
      setAgents([]);
      setIsLoadingAgents(false);
      return;
    }

    const fetchAgents = async () => {
      setIsLoadingAgents(true);
      setError(null);

      try {
        const headers: Record<string, string> = {
          "x-orchestrate-endpoint": activeEnvironment.url,
          "x-orchestrate-deployment": activeEnvironment.type || "local",
        };

        if (activeEnvironment.apiKey) {
          headers["x-orchestrate-apikey"] = activeEnvironment.apiKey;
        }

        const response = await fetch("/api/orchestrate/agents", {
          headers,
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.error || "Failed to fetch agents");
        }

        setAgents(result.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Failed to load agents");
        setAgents([]);
      } finally {
        setIsLoadingAgents(false);
      }
    };

    fetchAgents();
  }, [activeEnvironment]);

  // Filter agents by search
  const filteredAgents = useMemo(() => {
    if (!searchQuery) return agents;
    const query = searchQuery.toLowerCase();
    return agents.filter(
      (agent) =>
        agent.name.toLowerCase().includes(query) ||
        agent.displayName?.toLowerCase().includes(query) ||
        agent.description?.toLowerCase().includes(query),
    );
  }, [agents, searchQuery]);

  return (
    <div className="h-full flex overflow-hidden rounded-lg border bg-background shadow-sm">
      {/* Left sidebar - Agent selector */}
      <div className="w-80 border-r flex flex-col min-h-0 bg-card">
        <div className="p-4 border-b bg-muted/50 shrink-0">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <div className="h-8 w-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <MessageSquare className="h-4 w-4 text-primary" />
            </div>
            Chat
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Select an agent to start chatting
          </p>
        </div>

        {/* Agent search */}
        <div className="p-3 border-b shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search agents..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Agent list - scrollable */}
        <div className="flex-1 min-h-0 overflow-auto">
          {isLoadingAgents ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : error ? (
            <div className="p-4 text-center">
              <AlertCircle className="h-8 w-8 text-destructive mx-auto mb-2" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : filteredAgents.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              <Bot className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">
                {agents.length === 0
                  ? "No agents available"
                  : "No agents match your search"}
              </p>
            </div>
          ) : (
            <div className="p-2 space-y-1">
              {filteredAgents.map((agent) => (
                <button
                  key={agent.id}
                  onClick={() => setSelectedAgent(agent)}
                  className={cn(
                    "w-full text-left p-3 rounded-lg transition-all duration-200 border",
                    selectedAgent?.id === agent.id
                      ? "bg-primary/15 border-primary/40 shadow-md"
                      : "bg-card/50 border-transparent hover:bg-muted hover:border-border",
                  )}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        "h-9 w-9 rounded-full flex items-center justify-center shrink-0 transition-colors",
                        selectedAgent?.id === agent.id
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      <Bot className="h-4 w-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={cn(
                          "text-sm font-medium truncate",
                          selectedAgent?.id === agent.id && "text-primary",
                        )}
                      >
                        {agent.displayName || agent.name}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {agent.name}
                      </p>
                      {agent.kind && (
                        <Badge
                          variant="secondary"
                          className="mt-1.5 text-[10px] px-1.5 py-0"
                        >
                          {agent.kind}
                        </Badge>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right side - Chat area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {selectedAgent ? (
          <AgentChat
            key={selectedAgent.id} // Force remount when agent changes
            agentId={selectedAgent.id}
            agentName={selectedAgent.name}
            agentDisplayName={selectedAgent.displayName}
            agentModel={selectedAgent.llm || selectedAgent.llmConfig?.model}
            className="h-full overflow-hidden"
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-muted/20">
            <div className="text-center">
              <div className="h-20 w-20 rounded-2xl bg-primary/20 flex items-center justify-center mx-auto mb-4">
                <MessageSquare className="h-10 w-10 text-primary" />
              </div>
              <h3 className="text-lg font-semibold">Select an Agent</h3>
              <p className="text-sm text-muted-foreground mt-1 max-w-[200px]">
                Choose an agent from the sidebar to start a conversation
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
