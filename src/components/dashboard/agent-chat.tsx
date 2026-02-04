/**
 * Agent Chat Component
 * Reusable chat interface for communicating with agents
 * Features:
 * - Per-agent chat threads stored in localStorage
 * - Thread history with ability to resume conversations
 * - Model information display
 * - Clear chat to start fresh
 */

"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import {
  Send,
  Loader2,
  Bot,
  User,
  AlertCircle,
  Trash2,
  Copy,
  Check,
  History,
  Plus,
  Cpu,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { useEnvironmentStore } from "@/lib/store";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
}

interface ChatThread {
  id: string;
  threadId: string | null;
  agentId: string;
  messages: Message[];
  model: string | null;
  createdAt: string;
  updatedAt: string;
  title: string; // First user message or "New Chat"
}

interface AgentChatProps {
  agentId: string;
  agentName: string;
  agentDisplayName?: string;
  agentModel?: string; // Model configured for the agent
  className?: string;
  onClose?: () => void;
}

// LocalStorage key prefix for chat threads
const CHAT_STORAGE_KEY = "orchestrate-chat-threads";

// Get all chat threads for an agent from localStorage
function getAgentThreads(agentId: string): ChatThread[] {
  try {
    const stored = localStorage.getItem(`${CHAT_STORAGE_KEY}-${agentId}`);
    if (stored) {
      const threads = JSON.parse(stored) as ChatThread[];
      // Convert timestamp strings back to Date objects
      return threads.map(t => ({
        ...t,
        messages: t.messages.map(m => ({
          ...m,
          timestamp: new Date(m.timestamp),
        })),
      }));
    }
  } catch (e) {
    console.error("Failed to load chat threads:", e);
  }
  return [];
}

// Save chat threads for an agent to localStorage
function saveAgentThreads(agentId: string, threads: ChatThread[]) {
  try {
    // Keep only last 10 threads per agent
    const toSave = threads.slice(0, 10);
    localStorage.setItem(`${CHAT_STORAGE_KEY}-${agentId}`, JSON.stringify(toSave));
  } catch (e) {
    console.error("Failed to save chat threads:", e);
  }
}

export function AgentChat({
  agentId,
  agentName,
  agentDisplayName,
  agentModel,
  className,
}: AgentChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [threadId, setThreadId] = useState<string | null>(null);
  const [currentModel, setCurrentModel] = useState<string | null>(agentModel || null);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [currentThreadLocalId, setCurrentThreadLocalId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevAgentIdRef = useRef<string>(agentId);

  const { getActiveEnvironment } = useEnvironmentStore();
  const activeEnvironment = getActiveEnvironment();

  // Load chat threads from localStorage when agent changes
  useEffect(() => {
    const threads = getAgentThreads(agentId);
    setChatThreads(threads);
    
    // If agent changed, start fresh
    if (prevAgentIdRef.current !== agentId) {
      setMessages([]);
      setThreadId(null);
      setCurrentThreadLocalId(null);
      setCurrentModel(agentModel || null);
      prevAgentIdRef.current = agentId;
    }
  }, [agentId, agentModel]);

  // Save current conversation to localStorage when messages change
  useEffect(() => {
    if (messages.length === 0) return;

    const now = new Date().toISOString();
    const title = messages.find(m => m.role === "user")?.content.slice(0, 50) || "New Chat";

    setChatThreads(prev => {
      let updated: ChatThread[];
      
      if (currentThreadLocalId) {
        // Update existing thread
        updated = prev.map(t => 
          t.id === currentThreadLocalId 
            ? { ...t, messages, threadId, model: currentModel, updatedAt: now, title }
            : t
        );
      } else {
        // Create new thread
        const newId = crypto.randomUUID();
        const newThread: ChatThread = {
          id: newId,
          threadId,
          agentId,
          messages,
          model: currentModel,
          createdAt: now,
          updatedAt: now,
          title,
        };
        setCurrentThreadLocalId(newId);
        updated = [newThread, ...prev];
      }

      // Save to localStorage
      saveAgentThreads(agentId, updated);
      return updated;
    });
  }, [messages, threadId, currentModel, agentId, currentThreadLocalId]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  // Focus textarea on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  const handleCopy = useCallback((text: string, messageId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(messageId);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const sendMessage = useCallback(async () => {
    if (!input.trim() || isLoading || !activeEnvironment) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: "user",
      content: input.trim(),
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input.trim();
    setInput("");
    setIsLoading(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-orchestrate-endpoint": activeEnvironment.url,
        "x-orchestrate-deployment": activeEnvironment.type || "local",
      };

      if (activeEnvironment.apiKey) {
        headers["x-orchestrate-apikey"] = activeEnvironment.apiKey;
      }

      const response = await fetch("/api/orchestrate/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          agentId,
          message: currentInput,
          threadId,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to get response");
      }

      // Store the thread ID for future messages
      if (result.data.threadId) {
        setThreadId(result.data.threadId);
      }

      // Store the model info
      if (result.data.model) {
        setCurrentModel(result.data.model);
      }

      // Get the assistant's response
      const assistantResponse = result.data.response;

      if (assistantResponse) {
        const assistantMessage: Message = {
          id: crypto.randomUUID(),
          role: "assistant",
          content: assistantResponse,
          timestamp: new Date(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
      }
    } catch (error) {
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: "assistant",
        content: error instanceof Error ? error.message : "An error occurred",
        timestamp: new Date(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, activeEnvironment, agentId, threadId]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  // Start a new chat (clear current and create fresh)
  const startNewChat = useCallback(() => {
    setMessages([]);
    setThreadId(null);
    setCurrentThreadLocalId(null);
    setCurrentModel(agentModel || null);
    textareaRef.current?.focus();
  }, [agentModel]);

  // Load a previous chat thread
  const loadThread = useCallback((thread: ChatThread) => {
    setMessages(thread.messages);
    setThreadId(thread.threadId);
    setCurrentThreadLocalId(thread.id);
    setCurrentModel(thread.model);
  }, []);

  // Delete a chat thread
  const deleteThread = useCallback((threadLocalId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChatThreads(prev => {
      const updated = prev.filter(t => t.id !== threadLocalId);
      saveAgentThreads(agentId, updated);
      return updated;
    });
    // If we deleted the current thread, start fresh
    if (currentThreadLocalId === threadLocalId) {
      startNewChat();
    }
  }, [agentId, currentThreadLocalId, startNewChat]);

  const displayName = agentDisplayName || agentName;

  // Format timestamp for thread list
  const formatThreadDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / (1000 * 60 * 60));
    const days = Math.floor(hours / 24);
    
    if (hours < 1) return "Just now";
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className={cn("flex flex-col h-full overflow-hidden", className)}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b bg-muted/50 shrink-0">
        <div className="flex items-center gap-3">
          <Avatar className="h-10 w-10 border-2 border-primary/30">
            <AvatarFallback className="bg-primary/20 text-primary">
              <Bot className="h-5 w-5" />
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-sm font-semibold">{displayName}</p>
            <p className="text-xs text-muted-foreground">{agentName}</p>
          </div>
        </div>
        <div className="flex items-center gap-1">
          {/* New Chat Button */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={startNewChat}
            title="New Chat"
          >
            <Plus className="h-4 w-4" />
          </Button>

          {/* Chat History Dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                disabled={chatThreads.length === 0}
                title="Chat History"
              >
                <History className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              <DropdownMenuLabel className="flex items-center justify-between">
                <span>Chat History</span>
                <Badge variant="secondary" className="text-xs">
                  {chatThreads.length}
                </Badge>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <ScrollArea className="max-h-64">
                {chatThreads.length === 0 ? (
                  <div className="p-2 text-sm text-muted-foreground text-center">
                    No previous chats
                  </div>
                ) : (
                  chatThreads.map((thread) => (
                    <DropdownMenuItem
                      key={thread.id}
                      className={cn(
                        "flex items-start justify-between gap-2 cursor-pointer",
                        currentThreadLocalId === thread.id && "bg-muted"
                      )}
                      onClick={() => loadThread(thread)}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">
                          {thread.title}...
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {thread.messages.length} messages • {formatThreadDate(thread.updatedAt)}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 shrink-0 hover:bg-destructive/10 hover:text-destructive"
                        onClick={(e) => deleteThread(thread.id, e)}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </DropdownMenuItem>
                  ))
                )}
              </ScrollArea>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Clear Current Chat */}
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={startNewChat}
            disabled={messages.length === 0}
            title="Clear Chat"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Model Info Bar */}
      {currentModel && (
        <div className="px-3 py-1.5 bg-gradient-to-r from-blue-500/5 to-transparent border-b flex items-center gap-2 text-xs text-muted-foreground shrink-0">
          <div className="flex items-center gap-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full">
            <Cpu className="h-3 w-3" />
            <span className="font-medium">{currentModel.split('/').pop()}</span>
          </div>
          {threadId && (
            <>
              <span className="mx-1 text-muted-foreground/50">•</span>
              <span className="truncate text-muted-foreground/70">Thread: {threadId.slice(0, 8)}...</span>
            </>
          )}
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 min-h-0 p-4" ref={scrollRef}>
        {messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center text-muted-foreground py-8">
            <Bot className="h-12 w-12 mb-4 opacity-50" />
            <p className="text-sm">Start a conversation with {displayName}</p>
            <p className="text-xs mt-1">
              Type a message below to begin
            </p>
            {chatThreads.length > 0 && (
              <Button
                variant="outline"
                size="sm"
                className="mt-4 gap-2"
                onClick={() => loadThread(chatThreads[0])}
              >
                <History className="h-3 w-3" />
                Resume last conversation
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  "flex gap-3",
                  message.role === "user" ? "justify-end" : "justify-start"
                )}
              >
                {message.role === "assistant" && (
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarFallback
                      className={cn(
                        message.isError
                          ? "bg-destructive/10 text-destructive"
                          : "bg-primary/10 text-primary"
                      )}
                    >
                      {message.isError ? (
                        <AlertCircle className="h-4 w-4" />
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}
                    </AvatarFallback>
                  </Avatar>
                )}
                <div
                  className={cn(
                    "group relative max-w-[80%] rounded-2xl px-4 py-2.5 text-sm",
                    message.role === "user"
                      ? "bg-primary text-primary-foreground rounded-br-sm"
                      : message.isError
                      ? "bg-destructive/20 text-destructive border border-destructive/30 rounded-bl-sm"
                      : "bg-muted border border-border rounded-bl-sm"
                  )}
                >
                  <p className="whitespace-pre-wrap">{message.content}</p>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-[10px] opacity-60">
                      {message.timestamp.toLocaleTimeString()}
                    </span>
                    {message.role === "assistant" && !message.isError && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5 opacity-0 group-hover:opacity-100 transition-opacity"
                        onClick={() => handleCopy(message.content, message.id)}
                      >
                        {copiedId === message.id ? (
                          <Check className="h-3 w-3 text-green-500" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
                {message.role === "user" && (
                  <Avatar className="h-8 w-8 shrink-0 border-2 border-primary/30">
                    <AvatarFallback className="bg-primary/20 text-primary">
                      <User className="h-4 w-4" />
                    </AvatarFallback>
                  </Avatar>
                )}
              </div>
            ))}
            {isLoading && (
              <div className="flex gap-3">
                <Avatar className="h-8 w-8 shrink-0 border-2 border-primary/30">
                  <AvatarFallback className="bg-primary/20 text-primary">
                    <Bot className="h-4 w-4" />
                  </AvatarFallback>
                </Avatar>
                <div className="bg-muted border border-border rounded-2xl rounded-bl-sm px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                    <span className="text-sm text-muted-foreground">
                      Thinking...
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </ScrollArea>

      {/* Input */}
      <div className="p-3 border-t shrink-0 bg-muted/30">
        <div className="flex gap-2">
          <Textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Message ${displayName}...`}
            className="min-h-[44px] max-h-32 resize-none bg-background"
            disabled={isLoading || !activeEnvironment}
          />
          <Button
            onClick={sendMessage}
            disabled={!input.trim() || isLoading || !activeEnvironment}
            className="shrink-0"
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
          </Button>
        </div>
        {!activeEnvironment && (
          <p className="text-xs text-destructive mt-2">
            No environment selected. Please select an environment first.
          </p>
        )}
      </div>
    </div>
  );
}
