"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { useCopyToClipboard } from "usehooks-ts";
import { ChatHeader } from "@/components/chat-header";
import {
  useElevenLabsChat,
  type ElevenLabsMessage,
} from "@/hooks/use-elevenlabs-chat";
import { cn } from "@/lib/utils";
import { Greeting } from "./greeting";
import { CopyIcon, SparklesIcon } from "./icons";
import { ElevenLabsInput } from "./elevenlabs-input";
import { MessageContent } from "./elements/message";
import { Response } from "./elements/response";
import { Action, Actions } from "./elements/actions";
import type { VisibilityType } from "./visibility-selector";
import { useIsMobile } from "@/hooks/use-mobile";

const ELEVENLABS_AGENT_ID =
  process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID || "";

export function Chat({
  id,
  initialMessages: _initialMessages,
  initialChatModel: _initialChatModel,
  initialVisibilityType,
  isReadonly,
  autoResume: _autoResume,
}: {
  id: string;
  initialMessages: unknown[];
  initialChatModel: string;
  initialVisibilityType: VisibilityType;
  isReadonly: boolean;
  autoResume: boolean;
}) {
  const router = useRouter();
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();

  const {
    messages,
    status,
    isThinking,
    sendMessage,
    stopStreaming,
    isStreaming,
    mode,
    agentState,
    isMuted,
    error,
    startSession,
    endSession,
    toggleMute,
    getInputVolume,
    getOutputVolume,
    clearMessages,
  } = useElevenLabsChat(ELEVENLABS_AGENT_ID);

  const [input, setInput] = useState("");
  const [conversationMode, setConversationMode] = useState<"text" | "voice">("text");

  useEffect(() => {
    const handlePopState = () => {
      router.refresh();
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [router]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleSendMessage = useCallback(async () => {
    if (!input.trim()) return;
    const text = input;
    setInput("");
    await sendMessage(text);
  }, [input, sendMessage]);

  const handleStartVoice = useCallback(async () => {
    try {
      await startSession(true);
    } catch (error) {
      console.error("Failed to start voice session:", error);
    }
  }, [startSession]);

  const handleEndVoice = useCallback(async () => {
    try {
      await endSession();
    } catch (error) {
      console.error("Failed to end voice session:", error);
    }
  }, [endSession]);

  const handleSwitchMode = useCallback(async (newMode: "text" | "voice") => {
    setConversationMode(newMode);
    if (newMode === "voice") {
      if (messages.length > 0) {
        await clearMessages();
      }
      handleStartVoice();
    } else if (newMode === "text") {
      // Disconnect and clear conversation when switching to text mode
      if (status === "connected" && mode === "voice") {
        await handleEndVoice();
      }
      // Clear messages when switching from voice to text
      if (mode === "voice") {
        await clearMessages();
      }
    }
  }, [status, mode, handleStartVoice, handleEndVoice, clearMessages]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (!isMobile && e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendMessage();
      }
    },
    [handleSendMessage]
  );

  return (
    <div className="overscroll-behavior-contain flex h-dvh min-w-0 touch-pan-y flex-col bg-background">
      <ChatHeader />

      <div
        className="relative flex-1 overflow-hidden"
        ref={messagesContainerRef}
      >
        <div className="absolute inset-0 touch-pan-y overflow-y-auto">
          <div className="mx-auto flex min-w-0 max-w-4xl flex-col gap-4 px-2 py-4 md:gap-6 md:px-4">
            {messages.length === 0 && <Greeting />}

            {messages.map((message) => (
              <ElevenLabsMessageComponent
                key={message.id}
                message={message}
              />
            ))}

            {isThinking &&
              messages.length > 0 &&
              messages[messages.length - 1]?.isStreaming !== true && (
                <ThinkingMessage />
              )}

            <div className="min-h-[24px] min-w-[24px] shrink-0" ref={messagesEndRef} />
          </div>
        </div>
      </div>

      <div className="sticky bottom-0 z-1 mx-auto flex w-full max-w-4xl gap-2 border-t-0 bg-background px-2 pb-3 md:px-4 md:pb-4">
        {!isReadonly && (
          <ElevenLabsInput
            chatId={id}
            input={input}
            setInput={setInput}
            onSend={handleSendMessage}
            onKeyDown={handleKeyDown}
            onStop={stopStreaming}
            status={status}
            isThinking={isThinking}
            messages={messages}
            mode={conversationMode}
            agentState={agentState}
            isMuted={isMuted}
            error={error}
            onStartVoice={handleStartVoice}
            onEndVoice={handleEndVoice}
            onToggleMute={toggleMute}
            onSwitchMode={handleSwitchMode}
            getInputVolume={getInputVolume}
            getOutputVolume={getOutputVolume}
            sendMessage={sendMessage}
          />
        )}
      </div>
    </div>
  );
}

function ElevenLabsMessageComponent({
  message,
}: {
  message: ElevenLabsMessage;
}) {
  const [_, copyToClipboard] = useCopyToClipboard();
  const displayContent = message.isStreaming
    ? `${message.content}`
    : message.content;

  const handleCopy = async () => {
    if (!message.content) {
      toast.error("There's no text to copy!");
      return;
    }

    await copyToClipboard(message.content);
    toast.success("Copied to clipboard!");
  };

  return (
    <div
      className="group/message fade-in w-full animate-in duration-200"
      data-role={message.role}
      data-testid={`message-${message.role}`}
    >
      <div
        className={cn("flex w-full items-start gap-2 md:gap-3", {
          "justify-end": message.role === "user",
          "justify-start": message.role === "assistant",
        })}
      >
        {message.role === "assistant" && (
          <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
            <SparklesIcon size={14} />
          </div>
        )}

        <div
          className={cn("flex flex-col", {
            "w-full": message.role === "assistant",
            "max-w-[calc(100%-2.5rem)] sm:max-w-[min(fit-content,80%)]":
              message.role === "user",
          })}
        >
          <MessageContent
            className={cn({
              "wrap-break-word w-fit rounded-2xl px-3 py-2 text-right text-primary-foreground bg-primary":
                message.role === "user",
              "bg-transparent px-0 py-0 text-left":
                message.role === "assistant",
            })}
            data-testid="message-content"
          >
            <Response>{displayContent}</Response>
          </MessageContent>
          {message.role === "assistant" && !message.isStreaming && (
            <Actions className="-ml-0.5 mt-2 opacity-0 transition-opacity group-hover/message:opacity-100">
              <Action onClick={handleCopy} className="cursor-pointer" tooltip="Copy">
                <CopyIcon />
              </Action>
            </Actions>
          )}
        </div>
      </div>
    </div>
  );
}

function ThinkingMessage() {
  return (
    <div
      className="group/message fade-in w-full animate-in duration-300"
      data-role="assistant"
      data-testid="message-assistant-loading"
    >
      <div className="flex items-start justify-start gap-3">
        <div className="-mt-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-background ring-1 ring-border">
          <div className="animate-pulse">
            <SparklesIcon size={14} />
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 md:gap-4">
          <div className="flex items-center gap-1 p-0 text-muted-foreground text-sm">
            <span className="animate-pulse">Thinking</span>
            <span className="inline-flex">
              <span className="animate-bounce [animation-delay:0ms]">.</span>
              <span className="animate-bounce [animation-delay:150ms]">.</span>
              <span className="animate-bounce [animation-delay:300ms]">.</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
