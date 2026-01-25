import "server-only";

import type { ArtifactKind } from "@/components/artifact";
import type { VisibilityType } from "@/components/visibility-selector";
import { DEFAULT_USER_EMAIL } from "../constants";
import { generateUUID } from "../utils";

// In-memory storage types
export type User = {
  id: string;
  email: string;
  password: string | null;
};

export type Chat = {
  id: string;
  createdAt: Date;
  title: string;
  userId: string;
  visibility: VisibilityType;
};

export type DBMessage = {
  id: string;
  chatId: string;
  role: string;
  parts: any;
  attachments: any;
  createdAt: Date;
};

export type Vote = {
  chatId: string;
  messageId: string;
  isUpvoted: boolean;
};

export type Document = {
  id: string;
  createdAt: Date;
  title: string;
  content: string | null;
  kind: ArtifactKind;
  userId: string;
};

export type Suggestion = {
  id: string;
  documentId: string;
  documentCreatedAt: Date;
  originalText: string;
  suggestedText: string;
  description: string | null;
  isResolved: boolean;
  userId: string;
  createdAt: Date;
};

export type Stream = {
  id: string;
  chatId: string;
  createdAt: Date;
};

// In-memory storage
const storage = {
  users: new Map<string, User>(),
  chats: new Map<string, Chat>(),
  messages: new Map<string, DBMessage>(),
  votes: new Map<string, Vote>(),
  documents: new Map<string, Document[]>(),
  suggestions: new Map<string, Suggestion>(),
  streams: new Map<string, Stream>(),
};

// Default user
let defaultUser: User | null = null;

export async function getOrCreateDefaultUser(): Promise<User> {
  if (defaultUser) {
    return defaultUser;
  }

  // Check if default user exists
  for (const user of storage.users.values()) {
    if (user.email === DEFAULT_USER_EMAIL) {
      defaultUser = user;
      return user;
    }
  }

  // Create default user
  const newUser: User = {
    id: generateUUID(),
    email: DEFAULT_USER_EMAIL,
    password: null,
  };
  storage.users.set(newUser.id, newUser);
  defaultUser = newUser;
  return newUser;
}

export async function getUser(email: string): Promise<User[]> {
  const users: User[] = [];
  for (const user of storage.users.values()) {
    if (user.email === email) {
      users.push(user);
    }
  }
  return users;
}

export async function saveChat({
  id,
  userId,
  title,
  visibility,
}: {
  id: string;
  userId: string;
  title: string;
  visibility: VisibilityType;
}) {
  const chat: Chat = {
    id,
    createdAt: new Date(),
    userId,
    title,
    visibility,
  };
  storage.chats.set(id, chat);
  return chat;
}

export async function deleteChatById({ id }: { id: string }) {
  const chat = storage.chats.get(id);
  if (!chat) return null;

  // Delete related votes
  for (const [key, vote] of storage.votes.entries()) {
    if (vote.chatId === id) {
      storage.votes.delete(key);
    }
  }

  // Delete related messages
  for (const [key, message] of storage.messages.entries()) {
    if (message.chatId === id) {
      storage.messages.delete(key);
    }
  }

  // Delete related streams
  for (const [key, stream] of storage.streams.entries()) {
    if (stream.chatId === id) {
      storage.streams.delete(key);
    }
  }

  storage.chats.delete(id);
  return chat;
}

export async function deleteAllChatsByUserId({ userId }: { userId: string }) {
  const chatIds: string[] = [];
  for (const chat of storage.chats.values()) {
    if (chat.userId === userId) {
      chatIds.push(chat.id);
    }
  }

  for (const chatId of chatIds) {
    await deleteChatById({ id: chatId });
  }

  return { deletedCount: chatIds.length };
}

export async function getChatsByUserId({
  id,
  limit,
  startingAfter,
  endingBefore,
}: {
  id: string;
  limit: number;
  startingAfter: string | null;
  endingBefore: string | null;
}) {
  let chats: Chat[] = [];
  for (const chat of storage.chats.values()) {
    if (chat.userId === id) {
      chats.push(chat);
    }
  }

  // Sort by createdAt descending
  chats.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  // Handle pagination
  if (startingAfter) {
    const startIndex = chats.findIndex((c) => c.id === startingAfter);
    if (startIndex !== -1) {
      chats = chats.slice(startIndex + 1);
    }
  } else if (endingBefore) {
    const endIndex = chats.findIndex((c) => c.id === endingBefore);
    if (endIndex !== -1) {
      chats = chats.slice(0, endIndex);
    }
  }

  const hasMore = chats.length > limit;
  return {
    chats: hasMore ? chats.slice(0, limit) : chats,
    hasMore,
  };
}

export async function getChatById({ id }: { id: string }) {
  return storage.chats.get(id) || null;
}

export async function saveMessages({ messages }: { messages: DBMessage[] }) {
  for (const msg of messages) {
    storage.messages.set(msg.id, msg);
  }
  return messages;
}

export async function updateMessage({
  id,
  parts,
}: {
  id: string;
  parts: DBMessage["parts"];
}) {
  const message = storage.messages.get(id);
  if (message) {
    message.parts = parts;
    storage.messages.set(id, message);
  }
  return message;
}

export async function getMessagesByChatId({ id }: { id: string }) {
  const messages: DBMessage[] = [];
  for (const message of storage.messages.values()) {
    if (message.chatId === id) {
      messages.push(message);
    }
  }
  // Sort by createdAt ascending
  messages.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return messages;
}

export async function voteMessage({
  chatId,
  messageId,
  type,
}: {
  chatId: string;
  messageId: string;
  type: "up" | "down";
}) {
  const key = `${chatId}-${messageId}`;
  const vote: Vote = {
    chatId,
    messageId,
    isUpvoted: type === "up",
  };
  storage.votes.set(key, vote);
  return vote;
}

export async function getVotesByChatId({ id }: { id: string }) {
  const votes: Vote[] = [];
  for (const vote of storage.votes.values()) {
    if (vote.chatId === id) {
      votes.push(vote);
    }
  }
  return votes;
}

export async function saveDocument({
  id,
  title,
  kind,
  content,
  userId,
}: {
  id: string;
  title: string;
  kind: ArtifactKind;
  content: string;
  userId: string;
}) {
  const doc: Document = {
    id,
    title,
    kind,
    content,
    userId,
    createdAt: new Date(),
  };

  const docs = storage.documents.get(id) || [];
  docs.push(doc);
  storage.documents.set(id, docs);
  return [doc];
}

export async function getDocumentsById({ id }: { id: string }) {
  const docs = storage.documents.get(id) || [];
  // Sort by createdAt ascending
  return docs.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
}

export async function getDocumentById({ id }: { id: string }) {
  const docs = storage.documents.get(id) || [];
  if (docs.length === 0) return null;
  // Return the latest version (sorted by createdAt descending)
  return docs.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())[0];
}

export async function deleteDocumentsByIdAfterTimestamp({
  id,
  timestamp,
}: {
  id: string;
  timestamp: Date;
}) {
  const docs = storage.documents.get(id) || [];
  const remaining = docs.filter((d) => d.createdAt <= timestamp);
  const deleted = docs.filter((d) => d.createdAt > timestamp);
  storage.documents.set(id, remaining);

  // Delete related suggestions
  for (const [key, suggestion] of storage.suggestions.entries()) {
    if (
      suggestion.documentId === id &&
      suggestion.documentCreatedAt > timestamp
    ) {
      storage.suggestions.delete(key);
    }
  }

  return deleted;
}

export async function saveSuggestions({
  suggestions,
}: {
  suggestions: Suggestion[];
}) {
  for (const suggestion of suggestions) {
    storage.suggestions.set(suggestion.id, suggestion);
  }
  return suggestions;
}

export async function getSuggestionsByDocumentId({
  documentId,
}: {
  documentId: string;
}) {
  const suggestions: Suggestion[] = [];
  for (const suggestion of storage.suggestions.values()) {
    if (suggestion.documentId === documentId) {
      suggestions.push(suggestion);
    }
  }
  return suggestions;
}

export async function getMessageById({ id }: { id: string }) {
  const message = storage.messages.get(id);
  return message ? [message] : [];
}

export async function deleteMessagesByChatIdAfterTimestamp({
  chatId,
  timestamp,
}: {
  chatId: string;
  timestamp: Date;
}) {
  const messagesToDelete: string[] = [];
  for (const [key, message] of storage.messages.entries()) {
    if (message.chatId === chatId && message.createdAt >= timestamp) {
      messagesToDelete.push(key);
    }
  }

  // Delete related votes
  for (const messageId of messagesToDelete) {
    const voteKey = `${chatId}-${messageId}`;
    storage.votes.delete(voteKey);
  }

  // Delete messages
  for (const key of messagesToDelete) {
    storage.messages.delete(key);
  }

  return { deletedCount: messagesToDelete.length };
}

export async function updateChatVisibilityById({
  chatId,
  visibility,
}: {
  chatId: string;
  visibility: "private" | "public";
}) {
  const chat = storage.chats.get(chatId);
  if (chat) {
    chat.visibility = visibility;
    storage.chats.set(chatId, chat);
  }
  return chat;
}

export async function updateChatTitleById({
  chatId,
  title,
}: {
  chatId: string;
  title: string;
}) {
  const chat = storage.chats.get(chatId);
  if (chat) {
    chat.title = title;
    storage.chats.set(chatId, chat);
  }
  return chat;
}

export async function getMessageCountByUserId({
  id,
  differenceInHours,
}: {
  id: string;
  differenceInHours: number;
}) {
  const cutoffTime = new Date(Date.now() - differenceInHours * 60 * 60 * 1000);
  let count = 0;

  // Get all chats for this user
  const userChatIds: string[] = [];
  for (const chat of storage.chats.values()) {
    if (chat.userId === id) {
      userChatIds.push(chat.id);
    }
  }

  // Count user messages in those chats after cutoff time
  for (const message of storage.messages.values()) {
    if (
      userChatIds.includes(message.chatId) &&
      message.role === "user" &&
      message.createdAt >= cutoffTime
    ) {
      count++;
    }
  }

  return count;
}

export async function createStreamId({
  streamId,
  chatId,
}: {
  streamId: string;
  chatId: string;
}) {
  const stream: Stream = {
    id: streamId,
    chatId,
    createdAt: new Date(),
  };
  storage.streams.set(streamId, stream);
  return stream;
}

export async function getStreamIdsByChatId({ chatId }: { chatId: string }) {
  const streams: Stream[] = [];
  for (const stream of storage.streams.values()) {
    if (stream.chatId === chatId) {
      streams.push(stream);
    }
  }
  // Sort by createdAt ascending
  streams.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  return streams.map((s) => s.id);
}
