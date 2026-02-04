/**
 * Agent Chat Component
 * Reusable chat interface for communicating with agents
 * Features:
 * - Per-agent chat threads stored in localStorage
 * - Thread history with ability to resume conversations
 * - Model information display
 * - Clear chat to start fresh
 * - Streaming mode with tool calls and reasoning visibility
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
  Zap,
  ZapOff,
  Wrench,
  ChevronDown,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { useEnvironmentStore } from "@/lib/store";

// Tool call information from streaming response
interface ToolCall {
  id: string;
  name: string;
  arguments?: Record<string, unknown>;
  result?: string;
  status: "pending" | "running" | "completed" | "error";
  startTime?: Date;
  endTime?: Date;
}

// Reasoning step from streaming response
interface ReasoningStep {
  id: string;
  content: string;
  timestamp: Date;
}

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  isError?: boolean;
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  reasoning?: ReasoningStep[];
}

interface ChatThread {
  id: string;
  threadId: string | null;
  agentId: string;
  messages: Message[];
  model: string | null;
  createdAt: string;
  updatedAt: string;
  title: string;
}

interface AgentChatProps {
  agentId: string;
  agentName: string;
  agentDisplayName?: string;
  agentModel?: string;
  className?: string;
  onClose?: () => void;
}

// LocalStorage key prefix for chat threads
const CHAT_STORAGE_KEY = "orchestrate-chat-threads";
const STREAMING_MODE_KEY = "orchestrate-chat-streaming-mode";

// Get all chat threads for an agent from localStorage
function getAgentThreads(agentId: string): ChatThread[] {
  try {
    const stored = localStorage.getItem(`${CHAT_STORAGE_KEY}-${agentId}`);
    if (stored) {
      const threads = JSON.parse(stored) as ChatThread[];
      return threads.map(t => ({
        ...t,
        messages: t.messages.map(m => ({
          ...m,
          timestamp: new Date(m.timestamp),
          toolCalls: m.toolCalls?.map(tc => ({
            ...tc,
            startTime: tc.startTime ? new Date(tc.startTime) : undefined,
            endTime: tc.endTime ? new Date(tc.endTime) : undefined,
          })),
          reasoning: m.reasoning?.map(r => ({
            ...r,
            timestamp: new Date(r.timestamp),
          })),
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
    const toSave = threads.slice(0, 10);
    localStorage.setItem(`${CHAT_STORAGE_KEY}-${agentId}`, JSON.stringify(toSave));
  } catch (e) {
    console.error("Failed to save chat threads:", e);
  }
}

// Get streaming mode preference
function getStreamingMode(): boolean {
  try {
    const stored = localStorage.getItem(STREAMING_MODE_KEY);
    return stored === "true";
  } catch {
    return false;
  }
}

// Save streaming mode preference
function saveStreamingMode(enabled: boolean) {
  try {
    localStorage.setItem(STREAMING_MODE_KEY, String(enabled));
  } catch (e) {
    console.error("Failed to save streaming mode:", e);
  }
}

// Parse SSE stream events
// The API returns JSON lines format: {"id": ..., "event": ..., "data": {...}}
interface StreamEvent {
  event: string;
  data: Record<string, unknown>;
}

function parseStreamLine(line: string): StreamEvent | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  
  try {
    // Handle both formats:
    // 1. JSON lines: {"id": ..., "event": ..., "data": {...}}
    // 2. SSE format: data: {...}
    let jsonStr = trimmed;
    if (trimmed.startsWith("data:")) {
      jsonStr = trimmed.slice(5).trim();
      if (!jsonStr || jsonStr === "[DONE]") return null;
    }
    
    const parsed = JSON.parse(jsonStr);
    return {
      event: parsed.event || "message",
      data: parsed.data || parsed,
    };
  } catch {
    return null;
  }
}

// Tool Call Card Component
function ToolCallCard({ toolCall, isExpanded, onToggle }: { 
  toolCall: ToolCall; 
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const statusIcon = {
    pending: <Clock className="h-3 w-3 text-muted-foreground" />,
    running: <Loader2 className="h-3 w-3 animate-spin text-blue-500" />,
    completed: <CheckCircle2 className="h-3 w-3 text-green-500" />,
    error: <XCircle className="h-3 w-3 text-destructive" />,
  }[toolCall.status];

  const statusColor = {
    pending: "bg-muted",
    running: "bg-blue-500/10 border-blue-500/20",
    completed: "bg-green-500/10 border-green-500/20",
    error: "bg-destructive/10 border-destructive/20",
  }[toolCall.status];

  return (
    <Collapsible open={isExpanded} onOpenChange={onToggle}>
      <CollapsibleTrigger asChild>
        <button className={cn(
          "w-full flex items-center gap-2 px-3 py-2 rounded-lg border text-left transition-colors hover:bg-muted/50",
          statusColor
        )}>
          <Wrench className="h-4 w-4 text-primary shrink-0" />
          <span className="flex-1 text-sm font-medium truncate">{toolCall.name}</span>
          {statusIcon}
          {isExpanded ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="mt-2">
        <div className="pl-6 space-y-2 text-xs">
          {toolCall.arguments && Object.keys(toolCall.arguments).length > 0 && (
            <div>
              <p className="text-muted-foreground font-medium mb-1">Arguments:</p>
              <pre className="bg-muted/50 p-2 rounded text-xs overflow-x-auto">
                {JSON.stringify(toolCall.arguments, null, 2)}
              </pre>
            </div>
          )}
          {toolCall.result && (
            <div>
              <p className="text-muted-foreground font-medium mb-1">Result:</p>
              <pre className="bg-muted/50 p-2 rounded text-xs overflow-x-auto max-h-32 whitespace-pre-wrap break-all">
                {toolCall.result}
              </pre>
            </div>
          )}
          {toolCall.startTime && toolCall.endTime && (
            <p className="text-muted-foreground">
              Duration: {(toolCall.endTime.getTime() - toolCall.startTime.getTime())}ms
            </p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

// Simple markdown renderer for chat messages
function renderMarkdown(text: string): React.ReactNode {
  if (!text) return null;
  
  // Split by code blocks first
  const parts = text.split(/(```[\s\S]*?```)/g);
  
  return parts.map((part, partIndex) => {
    // Handle code blocks
    if (part.startsWith('```')) {
      const match = part.match(/```(\w*)?\n?([\s\S]*?)```/);
      if (match) {
        const [, , code] = match;
        return (
          <pre key={partIndex} className="bg-background/50 border rounded-md p-3 my-2 overflow-x-auto text-xs">
            <code>{code.trim()}</code>
          </pre>
        );
      }
    }
    
    // Handle regular text with inline formatting
    const lines = part.split('\n');
    const elements: React.ReactNode[] = [];
    let inTable = false;
    let tableRows: string[] = [];
    
    lines.forEach((line, lineIndex) => {
      // Check if line is part of a table
      if (line.trim().startsWith('|') && line.trim().endsWith('|')) {
        if (!inTable) {
          inTable = true;
          tableRows = [];
        }
        tableRows.push(line);
        return;
      } else if (inTable) {
        // End of table, render it
        elements.push(renderTable(tableRows, `${partIndex}-table-${lineIndex}`));
        inTable = false;
        tableRows = [];
      }
      
      // Empty line
      if (!line.trim()) {
        elements.push(<br key={`${partIndex}-${lineIndex}`} />);
        return;
      }
      
      // Headers
      if (line.startsWith('### ')) {
        elements.push(<h3 key={`${partIndex}-${lineIndex}`} className="font-bold text-base mt-3 mb-1">{formatInlineMarkdown(line.slice(4))}</h3>);
        return;
      }
      if (line.startsWith('## ')) {
        elements.push(<h2 key={`${partIndex}-${lineIndex}`} className="font-bold text-lg mt-3 mb-1">{formatInlineMarkdown(line.slice(3))}</h2>);
        return;
      }
      if (line.startsWith('# ')) {
        elements.push(<h1 key={`${partIndex}-${lineIndex}`} className="font-bold text-xl mt-3 mb-1">{formatInlineMarkdown(line.slice(2))}</h1>);
        return;
      }
      
      // List items
      if (line.match(/^[\-\*]\s/)) {
        elements.push(
          <div key={`${partIndex}-${lineIndex}`} className="flex gap-2 ml-2">
            <span>•</span>
            <span>{formatInlineMarkdown(line.slice(2))}</span>
          </div>
        );
        return;
      }
      
      // Numbered list
      const numberedMatch = line.match(/^(\d+)\.\s(.*)/);
      if (numberedMatch) {
        elements.push(
          <div key={`${partIndex}-${lineIndex}`} className="flex gap-2 ml-2">
            <span>{numberedMatch[1]}.</span>
            <span>{formatInlineMarkdown(numberedMatch[2])}</span>
          </div>
        );
        return;
      }
      
      // Regular paragraph
      elements.push(<p key={`${partIndex}-${lineIndex}`} className="my-0.5">{formatInlineMarkdown(line)}</p>);
    });
    
    // Handle table at end of text
    if (inTable && tableRows.length > 0) {
      elements.push(renderTable(tableRows, `${partIndex}-table-end`));
    }
    
    return <span key={partIndex}>{elements}</span>;
  });
}

// Render markdown table
function renderTable(rows: string[], key: string): React.ReactNode {
  if (rows.length < 2) return null;
  
  const parseRow = (row: string) => 
    row.split('|').slice(1, -1).map(cell => cell.trim());
  
  const headers = parseRow(rows[0]);
  // Skip the separator row (index 1)
  const dataRows = rows.slice(2).map(parseRow);
  
  return (
    <div key={key} className="my-2 overflow-x-auto">
      <table className="min-w-full text-xs border-collapse">
        <thead>
          <tr className="border-b border-border">
            {headers.map((header, i) => (
              <th key={i} className="px-3 py-1.5 text-left font-semibold bg-muted/50">
                {formatInlineMarkdown(header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {dataRows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-border/50">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="px-3 py-1.5">
                  {formatInlineMarkdown(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Format inline markdown (bold, italic, code, links)
function formatInlineMarkdown(text: string): React.ReactNode {
  if (!text) return text;
  
  // Split by inline code first to avoid formatting inside code
  const codeParts = text.split(/(`[^`]+`)/g);
  
  return codeParts.map((part, i) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={i} className="bg-background/50 px-1 py-0.5 rounded text-xs font-mono">{part.slice(1, -1)}</code>;
    }
    
    // Handle bold and italic
    let result: React.ReactNode = part;
    
    // Bold: **text** or __text__
    const boldParts = part.split(/(\*\*[^*]+\*\*|__[^_]+__)/g);
    if (boldParts.length > 1) {
      result = boldParts.map((bp, bi) => {
        if ((bp.startsWith('**') && bp.endsWith('**')) || (bp.startsWith('__') && bp.endsWith('__'))) {
          return <strong key={bi}>{bp.slice(2, -2)}</strong>;
        }
        return bp;
      });
    }
    
    return <span key={i}>{result}</span>;
  });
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
  const [streamingMode, setStreamingMode] = useState(() => getStreamingMode());
  const [expandedToolCalls, setExpandedToolCalls] = useState<Set<string>>(new Set());
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const prevAgentIdRef = useRef<string>(agentId);
  const abortControllerRef = useRef<AbortController | null>(null);

  const { getActiveEnvironment } = useEnvironmentStore();
  const activeEnvironment = getActiveEnvironment();

  // Load chat threads from localStorage when agent changes
  useEffect(() => {
    const threads = getAgentThreads(agentId);
    setChatThreads(threads);
    
    if (prevAgentIdRef.current !== agentId) {
      setMessages([]);
      setThreadId(null);
      setCurrentThreadLocalId(null);
      setCurrentModel(agentModel || null);
      prevAgentIdRef.current = agentId;
    }
  }, [agentId, agentModel]);

  // Save streaming mode preference
  useEffect(() => {
    saveStreamingMode(streamingMode);
  }, [streamingMode]);

  // Save current conversation to localStorage when messages change
  useEffect(() => {
    if (messages.length === 0) return;

    const now = new Date().toISOString();
    const title = messages.find(m => m.role === "user")?.content.slice(0, 50) || "New Chat";

    setChatThreads(prev => {
      let updated: ChatThread[];
      
      if (currentThreadLocalId) {
        updated = prev.map(t => 
          t.id === currentThreadLocalId 
            ? { ...t, messages, threadId, model: currentModel, updatedAt: now, title }
            : t
        );
      } else {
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

  // Cleanup abort controller on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCopy = useCallback((text: string, messageId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(messageId);
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const toggleToolCall = useCallback((toolCallId: string) => {
    setExpandedToolCalls(prev => {
      const next = new Set(prev);
      if (next.has(toolCallId)) {
        next.delete(toolCallId);
      } else {
        next.add(toolCallId);
      }
      return next;
    });
  }, []);

  // Send message in simple mode (non-streaming)
  const sendMessageSimple = useCallback(async (messageContent: string) => {
    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-orchestrate-endpoint": activeEnvironment!.url,
        "x-orchestrate-deployment": activeEnvironment!.type || "local",
      };

      if (activeEnvironment!.apiKey) {
        headers["x-orchestrate-apikey"] = activeEnvironment!.apiKey;
      }

      const response = await fetch("/api/orchestrate/chat", {
        method: "POST",
        headers,
        body: JSON.stringify({
          agentId,
          message: messageContent,
          threadId,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || "Failed to get response");
      }

      if (result.data.threadId) {
        setThreadId(result.data.threadId);
      }

      if (result.data.model) {
        setCurrentModel(result.data.model);
      }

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
    }
  }, [activeEnvironment, agentId, threadId]);

  // Send message in streaming mode
  const sendMessageStreaming = useCallback(async (messageContent: string) => {
    const assistantMessageId = crypto.randomUUID();
    
    // Create initial streaming message
    const streamingMessage: Message = {
      id: assistantMessageId,
      role: "assistant",
      content: "",
      timestamp: new Date(),
      isStreaming: true,
      toolCalls: [],
      reasoning: [],
    };
    
    setMessages((prev) => [...prev, streamingMessage]);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "x-orchestrate-endpoint": activeEnvironment!.url,
        "x-orchestrate-deployment": activeEnvironment!.type || "local",
      };

      if (activeEnvironment!.apiKey) {
        headers["x-orchestrate-apikey"] = activeEnvironment!.apiKey;
      }

      abortControllerRef.current = new AbortController();

      const response = await fetch("/api/orchestrate/chat/stream", {
        method: "POST",
        headers,
        body: JSON.stringify({
          agentId,
          message: messageContent,
          threadId,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `HTTP ${response.status}`);
      }

      // Get thread ID from response header
      const responseThreadId = response.headers.get("X-Thread-ID");
      if (responseThreadId) {
        setThreadId(responseThreadId);
      }

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;

          const event = parseStreamLine(line);
          if (!event) continue;

          // Update message based on event type
          setMessages((prev) => {
            const msgIndex = prev.findIndex(m => m.id === assistantMessageId);
            if (msgIndex === -1) return prev;

            const updated = [...prev];
            const msg = { ...updated[msgIndex] };

            switch (event.event) {
              case "run.started":
                // Run started - extract thread ID
                if (event.data.thread_id) {
                  setThreadId(event.data.thread_id as string);
                }
                break;

              case "run.step.intermediate": {
                // Intermediate status message - can show as reasoning/thinking
                const data = event.data as Record<string, unknown>;
                const message = data.message as { key?: string; text?: string } | undefined;
                if (message?.text) {
                  const reasoningStep: ReasoningStep = {
                    id: crypto.randomUUID(),
                    content: message.text,
                    timestamp: new Date(),
                  };
                  msg.reasoning = [...(msg.reasoning || []), reasoningStep];
                }
                break;
              }

              case "run.step.delta": {
                // Step delta - contains tool calls and tool responses
                const data = event.data as Record<string, unknown>;
                const delta = data.delta as Record<string, unknown> | undefined;
                const stepDetails = delta?.step_details as Array<{
                  type: string;
                  tool_calls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
                  content?: string;
                  name?: string;
                  tool_call_id?: string;
                  args?: Record<string, unknown>;
                }> | undefined;

                if (stepDetails) {
                  for (const step of stepDetails) {
                    if (step.type === "tool_calls" && step.tool_calls) {
                      // Tool call started
                      for (const tc of step.tool_calls) {
                        // Check if tool call already exists
                        const exists = msg.toolCalls?.some(existing => existing.id === tc.id);
                        if (!exists) {
                          const newToolCall: ToolCall = {
                            id: tc.id,
                            name: tc.name,
                            arguments: tc.args,
                            status: "running",
                            startTime: new Date(),
                          };
                          msg.toolCalls = [...(msg.toolCalls || []), newToolCall];
                        }
                      }
                    } else if (step.type === "tool_response") {
                      // Tool response received
                      const toolCallId = step.tool_call_id;
                      if (toolCallId) {
                        msg.toolCalls = (msg.toolCalls || []).map(tc => 
                          tc.id === toolCallId
                            ? { ...tc, status: "completed" as const, result: step.content || "", endTime: new Date() }
                            : tc
                        );
                      }
                    } else if (step.type === "tool_call") {
                      // Another tool_call entry (often paired with tool_response)
                      // This contains the args - update existing tool call if needed
                      const toolCallId = step.tool_call_id;
                      if (toolCallId && step.args) {
                        msg.toolCalls = (msg.toolCalls || []).map(tc => 
                          tc.id === toolCallId && !tc.arguments
                            ? { ...tc, arguments: step.args }
                            : tc
                        );
                      }
                    }
                  }
                }
                break;
              }

              case "run.tool_call.started":
              case "tool.started": {
                // Tool call started (alternative event format)
                const newToolCall: ToolCall = {
                  id: (event.data.tool_call_id || event.data.id || crypto.randomUUID()) as string,
                  name: (event.data.name || event.data.tool_name || "Unknown Tool") as string,
                  arguments: event.data.arguments as Record<string, unknown>,
                  status: "running",
                  startTime: new Date(),
                };
                msg.toolCalls = [...(msg.toolCalls || []), newToolCall];
                break;
              }

              case "run.tool_call.completed":
              case "tool.completed":
                // Tool call completed (alternative event format)
                msg.toolCalls = (msg.toolCalls || []).map(tc => 
                  tc.id === (event.data.tool_call_id || event.data.id)
                    ? { ...tc, status: "completed" as const, result: event.data.result as string, endTime: new Date() }
                    : tc
                );
                break;

              case "run.tool_call.error":
              case "tool.error":
                // Tool call errored
                msg.toolCalls = (msg.toolCalls || []).map(tc => 
                  tc.id === (event.data.tool_call_id || event.data.id)
                    ? { ...tc, status: "error" as const, result: event.data.error as string, endTime: new Date() }
                    : tc
                );
                break;

              case "run.reasoning":
              case "reasoning": {
                // Reasoning step
                const reasoningStep: ReasoningStep = {
                  id: crypto.randomUUID(),
                  content: (event.data.content || event.data.text || "") as string,
                  timestamp: new Date(),
                };
                msg.reasoning = [...(msg.reasoning || []), reasoningStep];
                break;
              }

              case "run.message.delta":
              case "message.delta":
              case "delta": {
                // Content delta - append to message
                // API format: delta.content[0].text for nested structure
                const data = event.data as Record<string, unknown>;
                const delta = data.delta as Record<string, unknown> | undefined;
                let deltaContent = "";
                
                // Try nested structure first: delta.content[0].text
                if (delta?.content && Array.isArray(delta.content)) {
                  const contentArray = delta.content as Array<{ text?: string; response_type?: string }>;
                  deltaContent = contentArray.map(c => c.text || "").join("");
                } else if (delta?.content && typeof delta.content === "string") {
                  // Flat structure: delta.content as string
                  deltaContent = delta.content;
                } else if (data.content && typeof data.content === "string") {
                  // Direct content
                  deltaContent = data.content;
                } else if (data.text && typeof data.text === "string") {
                  // Direct text
                  deltaContent = data.text;
                }
                
                if (deltaContent) {
                  msg.content += deltaContent;
                }
                break;
              }

              case "run.message.completed":
              case "message.completed":
              case "done":
                // Message completed
                msg.isStreaming = false;
                if (event.data.model) {
                  setCurrentModel(event.data.model as string);
                }
                break;

              case "run.completed":
                msg.isStreaming = false;
                break;

              case "error":
                msg.isError = true;
                msg.content = (event.data.message || event.data.error || "An error occurred") as string;
                msg.isStreaming = false;
                break;
            }

            updated[msgIndex] = msg;
            return updated;
          });
        }
      }

      // Mark streaming as complete
      setMessages((prev) => 
        prev.map(m => m.id === assistantMessageId ? { ...m, isStreaming: false } : m)
      );

    } catch (error) {
      if ((error as Error).name === "AbortError") {
        // Request was cancelled
        setMessages((prev) => 
          prev.map(m => m.id === assistantMessageId 
            ? { ...m, isStreaming: false, content: m.content || "Request cancelled" } 
            : m
          )
        );
      } else {
        setMessages((prev) => 
          prev.map(m => m.id === assistantMessageId 
            ? { ...m, isStreaming: false, isError: true, content: error instanceof Error ? error.message : "An error occurred" } 
            : m
          )
        );
      }
    }
  }, [activeEnvironment, agentId, threadId]);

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
      if (streamingMode) {
        await sendMessageStreaming(currentInput);
      } else {
        await sendMessageSimple(currentInput);
      }
    } finally {
      setIsLoading(false);
    }
  }, [input, isLoading, activeEnvironment, streamingMode, sendMessageSimple, sendMessageStreaming]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const startNewChat = useCallback(() => {
    abortControllerRef.current?.abort();
    setMessages([]);
    setThreadId(null);
    setCurrentThreadLocalId(null);
    setCurrentModel(agentModel || null);
    textareaRef.current?.focus();
  }, [agentModel]);

  const loadThread = useCallback((thread: ChatThread) => {
    setMessages(thread.messages);
    setThreadId(thread.threadId);
    setCurrentThreadLocalId(thread.id);
    setCurrentModel(thread.model);
  }, []);

  const deleteThread = useCallback((threadLocalId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setChatThreads(prev => {
      const updated = prev.filter(t => t.id !== threadLocalId);
      saveAgentThreads(agentId, updated);
      return updated;
    });
    if (currentThreadLocalId === threadLocalId) {
      startNewChat();
    }
  }, [agentId, currentThreadLocalId, startNewChat]);

  const displayName = agentDisplayName || agentName;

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
          {/* Streaming Mode Toggle */}
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-2 px-2 py-1 rounded-md bg-muted/50 mr-2">
                  <Switch
                    id="streaming-mode"
                    checked={streamingMode}
                    onCheckedChange={setStreamingMode}
                    className="scale-75"
                  />
                  <Label 
                    htmlFor="streaming-mode" 
                    className={cn(
                      "text-xs cursor-pointer flex items-center gap-1",
                      streamingMode ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {streamingMode ? <Zap className="h-3 w-3" /> : <ZapOff className="h-3 w-3" />}
                    Stream
                  </Label>
                </div>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                <p className="text-xs max-w-48">
                  {streamingMode 
                    ? "Streaming mode: See tool calls and reasoning in real-time"
                    : "Simple mode: Get complete responses"
                  }
                </p>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>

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

      {/* Model & Thread Info Bar */}
      {(currentModel || threadId) && (
        <div className="px-3 py-1.5 bg-gradient-to-r from-blue-500/5 to-transparent border-b flex items-center gap-2 text-xs text-muted-foreground shrink-0">
          {currentModel && (
            <div className="flex items-center gap-1.5 bg-blue-500/10 text-blue-600 dark:text-blue-400 px-2 py-0.5 rounded-full">
              <Cpu className="h-3 w-3" />
              <span className="font-medium">{currentModel.split('/').pop()}</span>
            </div>
          )}
          {streamingMode && (
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-4 gap-1">
              <Zap className="h-2.5 w-2.5" />
              Streaming
            </Badge>
          )}
          {threadId && (
            <>
              {currentModel && <span className="mx-1 text-muted-foreground/50">•</span>}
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
              {streamingMode 
                ? "Streaming mode enabled - see tool calls and reasoning in real-time"
                : "Type a message below to begin"
              }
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
                <div className={cn(
                  "max-w-[80%] space-y-2",
                  message.role === "user" ? "order-first" : ""
                )}>
                  {/* Tool Calls (streaming mode) */}
                  {message.toolCalls && message.toolCalls.length > 0 && (
                    <div className="space-y-2">
                      {message.toolCalls.map((tc) => (
                        <ToolCallCard
                          key={tc.id}
                          toolCall={tc}
                          isExpanded={expandedToolCalls.has(tc.id)}
                          onToggle={() => toggleToolCall(tc.id)}
                        />
                      ))}
                    </div>
                  )}

                  {/* Message Content */}
                  <div
                    className={cn(
                      "group relative rounded-2xl px-4 py-2.5 text-sm",
                      message.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : message.isError
                        ? "bg-destructive/20 text-destructive border border-destructive/30 rounded-bl-sm"
                        : "bg-muted border border-border rounded-bl-sm"
                    )}
                  >
                    <div className="prose-sm max-w-none">
                      {message.role === "assistant" && !message.isError ? (
                        <>
                          {renderMarkdown(message.content || (message.isStreaming ? "" : "..."))}
                          {message.isStreaming && (
                            <span className="inline-block w-2 h-4 ml-0.5 bg-primary animate-pulse rounded-sm" />
                          )}
                        </>
                      ) : (
                        <p className="whitespace-pre-wrap">
                          {message.content || (message.isStreaming ? "" : "...")}
                          {message.isStreaming && (
                            <span className="inline-block w-2 h-4 ml-0.5 bg-primary animate-pulse rounded-sm" />
                          )}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-[10px] opacity-60">
                        {message.timestamp.toLocaleTimeString()}
                        {message.isStreaming && " • Streaming..."}
                      </span>
                      {message.role === "assistant" && !message.isError && !message.isStreaming && (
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
            {isLoading && !streamingMode && (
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
