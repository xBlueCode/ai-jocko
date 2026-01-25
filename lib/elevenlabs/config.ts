export const ELEVENLABS_CONFIG = {
  agentId: process.env.NEXT_PUBLIC_ELEVENLABS_AGENT_ID || "",
  apiKey: process.env.NEXT_PUBLIC_ELEVENLABS_API_KEY || "",
  voiceId: process.env.NEXT_PUBLIC_VOICE_ID || "",
} as const;

export type ElevenLabsMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: Date;
};

export type ElevenLabsStatus = "idle" | "connecting" | "connected" | "error";
