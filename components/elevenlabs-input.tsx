"use client";

import { memo, useRef, useEffect, useCallback } from "react";
import { useWindowSize } from "usehooks-ts";
import { motion } from "framer-motion";
import type { 
  ElevenLabsMessage, 
  ElevenLabsStatus, 
  AgentState,
  ConversationMode 
} from "@/hooks/use-elevenlabs-chat";
import {
  PromptInput,
  PromptInputSubmit,
  PromptInputTextarea,
} from "./elements/prompt-input";
import { MessageSquare, PhoneOff, Mic, MicOff } from "lucide-react";
import { ArrowUpIcon, StopIcon } from "./icons";
import { Button } from "./ui/button";
import { Orb } from "./ui/orb";
import { useRouter } from "next/navigation";
import { Suggestion } from "./elements/suggestion";


const AudioBarsIcon = ({ size = 16, className }: { size?: number; className?: string }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    className={className}
  >
    <rect x="4" y="8" width="3" height="8" rx="1.5" fill="currentColor">
      <animate
        attributeName="height"
        values="8;16;8"
        dur="1s"
        repeatCount="indefinite"
      />
      <animate
        attributeName="y"
        values="8;4;8"
        dur="1s"
        repeatCount="indefinite"
      />
    </rect>
    <rect x="10.5" y="4" width="3" height="16" rx="1.5" fill="currentColor">
      <animate
        attributeName="height"
        values="16;8;16"
        dur="1s"
        repeatCount="indefinite"
        begin="0.2s"
      />
      <animate
        attributeName="y"
        values="4;8;4"
        dur="1s"
        repeatCount="indefinite"
        begin="0.2s"
      />
    </rect>
    <rect x="17" y="6" width="3" height="12" rx="1.5" fill="currentColor">
      <animate
        attributeName="height"
        values="12;10;12"
        dur="1s"
        repeatCount="indefinite"
        begin="0.4s"
      />
      <animate
        attributeName="y"
        values="6;7;6"
        dur="1s"
        repeatCount="indefinite"
        begin="0.4s"
      />
    </rect>
  </svg>
);

interface ElevenLabsInputProps {
  chatId: string;
  input: string;
  setInput: (value: string) => void;
  onSend: () => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onStop: () => void;
  status: ElevenLabsStatus;
  isThinking: boolean;
  messages: ElevenLabsMessage[];
  mode: ConversationMode;
  agentState: AgentState;
  isMuted: boolean;
  error: string | null;
  onStartVoice: () => void;
  onEndVoice: () => void;
  onToggleMute: () => void;
  onSwitchMode: (mode: ConversationMode) => void;
  getInputVolume: () => number;
  getOutputVolume: () => number;
  sendMessage: (text: string) => Promise<void>;
}

function PureElevenLabsInput({
  chatId,
  input,
  setInput,
  onSend,
  onKeyDown,
  onStop,
  status,
  isThinking,
  messages,
  mode,
  agentState,
  isMuted,
  error,
  onStartVoice,
  onEndVoice,
  onToggleMute,
  onSwitchMode,
  getInputVolume,
  getOutputVolume,
  sendMessage,
}: ElevenLabsInputProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { width } = useWindowSize();
  const router = useRouter();

  const adjustHeight = useCallback(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "44px";
    }
  }, []);

  useEffect(() => {
    if (textareaRef.current) {
      adjustHeight();
    }
  }, [adjustHeight]);

  const hasAutoFocused = useRef(false);
  useEffect(() => {
    if (!hasAutoFocused.current && width && mode === "text") {
      const timer = setTimeout(() => {
        textareaRef.current?.focus();
        hasAutoFocused.current = true;
      }, 100);
      return () => clearTimeout(timer);
    }
  }, [width, mode]);

  const handleInput = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(event.target.value);
  };

  const isConnecting = status === "connecting";
  const isConnected = status === "connected";
  const isStreaming = messages.length > 0 && messages[messages.length - 1]?.isStreaming === true;
  const showStopButton = isStreaming || isThinking;

  const showSuggestedActions = mode === "text" && messages.length === 0;

  if (mode === "voice") {
    return (
      <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background p-2 sm:p-4">
        <div className="flex flex-col items-center gap-1 sm:gap-2">
          <div className="text-center">
            <p className="text-muted-foreground text-xs sm:text-sm mt-1 sm:mt-2">
              {isConnecting
                ? "Connecting..."
                : isConnected
                ? "How can I help you today?"
                : "Ready to start"}
            </p>
            {error && (
              <p className="text-red-500 text-xs sm:text-sm mt-1 sm:mt-2">
                Error: {error}
              </p>
            )}
          </div>

          <div className="flex flex-col items-center gap-3 sm:gap-6">
            <div className="flex justify-center">
              <div className="relative">
                <div className="bg-muted relative h-64 w-64 sm:h-80 sm:w-80 md:h-96 md:w-96 rounded-full">
                  <div className="bg-background h-full w-full overflow-hidden rounded-full shadow-[inset_0_0_12px_rgba(0,0,0,0.05)] dark:shadow-[inset_0_0_12px_rgba(0,0,0,0.3)]">
                    <Orb
                      colors={["#E5E7EB", "#9CA3AF"]}
                      seed={3000}
                      agentState={agentState}
                      volumeMode="manual"
                      getInputVolume={getInputVolume}
                      getOutputVolume={getOutputVolume}
                    />
                  </div>
                  
                  {/* Center controls */}
                  <div className="absolute inset-0 flex items-center justify-center gap-3">
                    {!isConnected && !isConnecting && (
                      <div 
                        onClick={onStartVoice} 
                        className="cursor-pointer w-fit bg-white dark:bg-white rounded-full gap-2 p-1 shadow-lg flex items-center justify-center hover:bg-gray-50 transition-colors"
                      >
                        <Button
                          size="icon"
                          className="size-8 cursor-pointer rounded-full"
                          disabled={isConnecting}
                        >
                          <AudioBarsIcon size={20} />
                        </Button>
                        <span className="text-black text-sm font-medium mr-2">
                          {isConnecting ? "Connecting..." : "Start a call"}
                        </span>
                      </div>
                    )}

                    {(isConnected || isConnecting) && (
                      <>
                        <div className="bg-white dark:bg-white rounded-full px-4 py-2.5 shadow-lg flex items-center justify-center">
                          <span className="text-black text-sm font-medium">
                            {agentState === "listening"
                              ? "Listening..."
                              : agentState === "talking"
                              ? "Speaking..."
                              : agentState === "thinking"
                              ? "Thinking..."
                              : "Connected"}
                          </span>
                        </div>
                        
                        <div className="absolute bottom-0 flex gap-2">
                          <div className="p-1 rounded-full bg-white dark:bg-black">
                            <Button
                              size="icon"
                              className="size-10 cursor-pointer rounded-full"
                              onClick={onToggleMute}
                              variant={isMuted ? "outline" : "default"}
                            >
                              {isMuted ? <MicOff className="size-6" /> : <Mic className="size-6" />}
                            </Button>
                          </div>
                          
                          <div className="p-1 rounded-full bg-white dark:bg-black">
                            <Button
                              size="icon"
                              className="size-10 cursor-pointer rounded-full"
                              onClick={onEndVoice}
                            >
                              <PhoneOff className="size-6" />
                            </Button>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Back to Chat button - positioned at bottom */}
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2">
          <Button
            onClick={() => {
              router.push("/");
              router.refresh();
            }}
            variant="outline"
            size="sm"
            className="gap-2"
          >
            <MessageSquare size={14} />
            Back to Chat
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex w-full flex-col gap-4">
      {showSuggestedActions && (
        <div
          className="grid w-full gap-2 sm:grid-cols-2"
          data-testid="suggested-actions"
        >
          {[
            "How do I take ownership when my team isn't performing?",
            "What's the most important quality of a leader?",
            "How do I deal with conflict between team members?",
            "How do I get my boss to understand my team's challenges?",
          ].map((suggestedAction, index) => (
            <motion.div
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              initial={{ opacity: 0, y: 20 }}
              key={suggestedAction}
              transition={{ delay: 0.05 * index }}
            >
              <Suggestion
                className="h-auto w-full whitespace-normal p-3 text-left"
                onClick={(suggestion) => {
                  window.history.pushState({}, "", `/chat/${chatId}`);
                  sendMessage(suggestion);
                }}
                suggestion={suggestedAction}
              >
                {suggestedAction}
              </Suggestion>
            </motion.div>
          ))}
        </div>
      )}

      <PromptInput
        className="rounded-xl border border-border bg-background p-3 shadow-xs transition-all duration-200 focus-within:border-border hover:border-muted-foreground/50"
        onSubmit={(event) => {
          event.preventDefault();
          if (!input.trim()) return;
          if (isConnecting) return;
          onSend();
        }}
      >
        <div className="flex flex-row items-end gap-2">
          <PromptInputTextarea
            className="grow resize-none border-0! border-none! bg-transparent p-2 text-base outline-none ring-0 [-ms-overflow-style:none] [scrollbar-width:none] placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-0 focus-visible:ring-offset-0 [&::-webkit-scrollbar]:hidden"
            data-testid="multimodal-input"
            disableAutoResize={true}
            maxHeight={200}
            minHeight={44}
            onChange={handleInput}
            onKeyDown={onKeyDown}
            placeholder="Send a message..."
            ref={textareaRef}
            rows={1}
            value={input}
            disabled={isConnecting}
          />
          
          <Button
            onClick={() => onSwitchMode("voice")}
            size="icon"
            variant="ghost"
            className="size-8 shrink-0 rounded-full transition-colors duration-200 hover:bg-muted"
            title="Switch to voice mode"
          >
            <AudioBarsIcon size={16} />
          </Button>

          {showStopButton ? (
            <Button
              className="size-7 rounded-full bg-foreground p-1 text-background transition-colors duration-200 hover:bg-foreground/90 disabled:bg-muted disabled:text-muted-foreground"
              data-testid="stop-button"
              onClick={(event) => {
                event.preventDefault();
                onStop();
              }}
            >
              <StopIcon size={14} />
            </Button>
          ) : (
            <PromptInputSubmit
              className="size-8 shrink-0 rounded-full bg-primary text-primary-foreground transition-colors duration-200 hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground"
              data-testid="send-button"
              disabled={!input.trim() || isConnecting}
              status={isConnecting ? "submitted" : "ready"}
            >
              <ArrowUpIcon size={14} />
            </PromptInputSubmit>
          )}
        </div>
      </PromptInput>
    </div>
  );
}

export const ElevenLabsInput = memo(PureElevenLabsInput);
