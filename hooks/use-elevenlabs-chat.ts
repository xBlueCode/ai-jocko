"use client";

import { useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useState, useRef } from "react";
import { generateUUID } from "@/lib/utils";

export interface ElevenLabsMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  createdAt: Date;
}

export type ElevenLabsStatus = "disconnected" | "connecting" | "connected";
export type AgentState = null | "thinking" | "listening" | "talking";
export type ConversationMode = "text" | "voice";

// Greeting messages to filter out (common ElevenLabs agent greetings)
const GREETING_PATTERNS = [
  /^Hi,?\s+this\s+is\s+.*how\s+can\s+I\s+help/i,
  /^Hello,?\s+this\s+is\s+.*how\s+can\s+I\s+help/i,
  /^Hey,?\s+this\s+is\s+.*how\s+can\s+I\s+help/i,
];

const isGreetingMessage = (content: string): boolean => {
  const trimmed = content.trim();
  return GREETING_PATTERNS.some(pattern => pattern.test(trimmed));
};

export function useElevenLabsChat(agentId: string) {
  const [messages, setMessages] = useState<ElevenLabsMessage[]>([]);
  const [status, setStatus] = useState<ElevenLabsStatus>("disconnected");
  const [isThinking, setIsThinking] = useState(false);
  const [mode, setMode] = useState<ConversationMode>("text");
  const [agentState, setAgentState] = useState<AgentState>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [partsCount, setPartsCount] = useState(0);

  const conversation = useConversation({
    micMuted: isMuted,
    onConnect: () => {
      setStatus("connected");
      if (mode === "voice") {
        setAgentState("listening");
      }
    },
    onDisconnect: () => {
      setStatus("disconnected");
      setIsThinking(false);
      setAgentState(null);
    },
    onMessage: (message) => {
      if (mode === "voice" && message.message) {
        const newMessage: ElevenLabsMessage = {
          id: generateUUID(),
          role: message.source === "user" ? "user" : "assistant",
          content: message.message,
          createdAt: new Date(),
        };
        setMessages((prev) => [...prev, newMessage]);
      }
    },
    onAgentChatResponsePart: (part) => {
      if (part.type === "start") {
        setPartsCount(0);
        setMessages((prev) => [
          ...prev,
          {
            id: generateUUID(),
            role: "assistant",
            content: "",
            isStreaming: true,
            createdAt: new Date(),
          },
        ]);
      } else if (part.type === "delta") {
        setPartsCount((prev) => {
          const newCount = prev + 1;
          if (newCount > 1) {
            setIsThinking(false);
          }
          return newCount;
        });
        
        if (part.text) {
          setMessages((prev) => {
            const lastMessage = prev[prev.length - 1];
            if (
              lastMessage &&
              lastMessage.role === "assistant" &&
              lastMessage.isStreaming
            ) {
              const newContent = lastMessage.content + part.text;
              
              // Check if this is a greeting message and filter it out
              if (isGreetingMessage(newContent)) {
                console.log("Filtering out greeting message during streaming");
                return prev.slice(0, -1);
              }
              
              return [
                ...prev.slice(0, -1),
                {
                  ...lastMessage,
                  content: newContent,
                },
              ];
            }
            return prev;
          });
        }
      } else if (part.type === "stop") {
        setMessages((prev) => {
          const lastMessage = prev[prev.length - 1];
          if (
            lastMessage &&
            lastMessage.role === "assistant" &&
            lastMessage.isStreaming
          ) {
            // If the message is a greeting, remove it entirely
            if (isGreetingMessage(lastMessage.content)) {
              console.log("Removing greeting message after streaming complete");
              return prev.slice(0, -1);
            }
            
            return [
              ...prev.slice(0, -1),
              {
                ...lastMessage,
                isStreaming: false,
              },
            ];
          }
          return prev;
        });
      }
    },
    onError: (error: any) => {
      console.error("ElevenLabs error:", error);
      setStatus("disconnected");
      setIsThinking(false);
      setAgentState(null);
      const errorMsg = typeof error === "string" ? error : error?.message || "An error occurred";
      setError(errorMsg);
    },
  });

  useEffect(() => {
    if (mode === "voice" && status === "connected") {
      if (conversation.isSpeaking) {
        setAgentState("talking");
      } else {
        setAgentState("listening");
      }
    } else if (status === "connecting") {
      setAgentState("thinking");
    } else {
      setAgentState(null);
    }
  }, [mode, status, conversation.isSpeaking]);

  const startSession = useCallback(async (voiceMode: boolean = false) => {
    try {
      setError(null);
      setStatus("connecting");
      setMode(voiceMode ? "voice" : "text");

      if (voiceMode) {
        await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      await conversation.startSession({
        agentId,
        connectionType: voiceMode ? "webrtc" : "websocket",
        overrides: {
          conversation: {
            textOnly: !voiceMode,
          },
        },
        onStatusChange: (statusUpdate) => {
          setStatus(statusUpdate.status as ElevenLabsStatus);
          if (voiceMode) {
            if (statusUpdate.status === "connected") {
              setAgentState("listening");
            } else if (statusUpdate.status === "connecting") {
              setAgentState("thinking");
            }
          }
        },
      });
    } catch (error) {
      console.error("Failed to start session:", error);
      setStatus("disconnected");
      setAgentState(null);
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setError("Please enable microphone permissions in your browser.");
      } else {
        setError(error instanceof Error ? error.message : "Failed to start session");
      }
      throw error;
    }
  }, [conversation, agentId]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;

      const userMessage: ElevenLabsMessage = {
        id: generateUUID(),
        role: "user",
        content: text.trim(),
        createdAt: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);
      setIsThinking(true);

      if (status === "disconnected") {
        try {
          await startSession(false);
          conversation.sendUserMessage(text.trim());
        } catch (error) {
          console.error("Failed to send message:", error);
          setIsThinking(false);
        }
      } else if (status === "connected") {
        conversation.sendUserMessage(text.trim());
      }
    },
    [status, conversation, startSession]
  );

  const stopStreaming = useCallback(async () => {
    setIsThinking(false);
    setPartsCount(0);
    setMessages((prev) => {
      const lastMessage = prev[prev.length - 1];
      if (
        lastMessage &&
        lastMessage.role === "assistant" &&
        lastMessage.isStreaming
      ) {
        return [
          ...prev.slice(0, -1),
          {
            ...lastMessage,
            isStreaming: false,
          },
        ];
      }
      return prev;
    });

    if (status === "connected") {
      try {
        await conversation.endSession();
      } catch (error) {
        console.error("Failed to stop streaming:", error);
      }
    }
    setStatus("disconnected");
    setAgentState(null);
  }, [status, conversation]);

  const endSession = useCallback(async () => {
    try {
      await conversation.endSession();
      setAgentState(null);
      setStatus("disconnected");
    } catch (error) {
      console.error("Failed to end session:", error);
      throw error;
    }
  }, [conversation]);

  const toggleMute = useCallback(() => {
    if (status === "connected" && mode === "voice") {
      setIsMuted((prev) => !prev);
    }
  }, [status, mode]);

  const clearMessages = useCallback(async () => {
    setMessages([]);
    setIsThinking(false);
    setPartsCount(0);

    if (status === "connected") {
      try {
        await conversation.endSession();
      } catch (error) {
        console.error("Failed to end session:", error);
      }
    }
    setStatus("disconnected");
    setAgentState(null);
  }, [status, conversation]);

  const getInputVolume = useCallback(() => {
    const rawValue = conversation.getInputVolume?.() ?? 0;
    return Math.min(1.0, Math.pow(rawValue, 0.5) * 2.5);
  }, [conversation]);

  const getOutputVolume = useCallback(() => {
    const rawValue = conversation.getOutputVolume?.() ?? 0;
    return Math.min(1.0, Math.pow(rawValue, 0.5) * 2.5);
  }, [conversation]);

  useEffect(() => {
    return () => {
      if (conversation.status === "connected") {
        conversation.endSession().catch(console.error);
      }
    };
  }, []);

  const isCurrentlyStreaming = Boolean(
    messages.length > 0 && messages[messages.length - 1]?.isStreaming
  );

  return {
    messages,
    status,
    isThinking,
    mode,
    agentState,
    isMuted,
    error,
    sendMessage,
    stopStreaming,
    clearMessages,
    isStreaming: isCurrentlyStreaming,
    startSession,
    endSession,
    toggleMute,
    getInputVolume,
    getOutputVolume,
  };
}
