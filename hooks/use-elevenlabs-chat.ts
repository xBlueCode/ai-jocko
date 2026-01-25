"use client";

import { useConversation } from "@elevenlabs/react";
import { useCallback, useEffect, useState } from "react";
import { generateUUID } from "@/lib/utils";

export interface ElevenLabsMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  isStreaming?: boolean;
  createdAt: Date;
}

export type ElevenLabsStatus = "disconnected" | "connecting" | "connected";

export function useElevenLabsChat(agentId: string) {
  const [messages, setMessages] = useState<ElevenLabsMessage[]>([]);
  const [status, setStatus] = useState<ElevenLabsStatus>("disconnected");
  const [isThinking, setIsThinking] = useState(false);

  const conversation = useConversation({
    onConnect: () => {
      setStatus("connected");
    },
    onDisconnect: () => {
      setStatus("disconnected");
      setIsThinking(false);
    },
    onAgentChatResponsePart: (part) => {
      if (part.type === "start") {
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
        setIsThinking(false);
        if (part.text) {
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
                  content: lastMessage.content + part.text,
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
    onError: (error) => {
      console.error("ElevenLabs error:", error);
      setStatus("disconnected");
      setIsThinking(false);
    },
  });

  const startSession = useCallback(async () => {
    try {
      setStatus("connecting");
      await conversation.startSession({
        agentId,
        connectionType: "websocket",
        overrides: {
          conversation: {
            textOnly: true,
          },
        },
      });
    } catch (error) {
      console.error("Failed to start session:", error);
      setStatus("disconnected");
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
          await startSession();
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
  }, [status, conversation]);

  const clearMessages = useCallback(async () => {
    setMessages([]);
    setIsThinking(false);

    if (status === "connected") {
      try {
        await conversation.endSession();
      } catch (error) {
        console.error("Failed to end session:", error);
      }
    }
    setStatus("disconnected");
  }, [status, conversation]);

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
    setMessages,
    status,
    isThinking,
    sendMessage,
    stopStreaming,
    clearMessages,
    isStreaming: isCurrentlyStreaming,
  };
}
