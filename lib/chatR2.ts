import {
  deleteObjectFromR2,
  getTextFromR2,
  isR2Configured,
  uploadBufferToR2,
} from "./r2";

export interface R2ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  type: string;
  mediaUrl?: string | null;
  isRead: boolean;
  createdAt: string;
  sender?: {
    id: string;
    name: string;
    avatar: string | null;
  };
}

interface R2ConversationPayload {
  conversationId: string;
  updatedAt: string;
  messages: R2ChatMessage[];
}

const RETENTION_DAYS_WITH_BOOKING = 30;
const RETENTION_DAYS_NO_BOOKING = 14;
const MAX_MESSAGES_PER_ROOM = 500;

export function getChatR2Key(conversationId: string): string {
  const safeId = conversationId.replace(/[^a-zA-Z0-9_-]/g, "");
  return `chats/${safeId}.json`;
}

export function isConversationExpired(params: {
  lastMessageAt?: Date | null;
  hasActiveOrDisputedBooking: boolean;
  hasAnyBooking: boolean;
}): boolean {
  if (params.hasActiveOrDisputedBooking) return false;
  if (!params.lastMessageAt) return false;

  const days = params.hasAnyBooking
    ? RETENTION_DAYS_WITH_BOOKING
    : RETENTION_DAYS_NO_BOOKING;
  const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
  return params.lastMessageAt.getTime() < cutoff;
}

export async function readConversationFromR2(
  conversationId: string
): Promise<R2ChatMessage[]> {
  if (!isR2Configured()) return [];
  const raw = await getTextFromR2(getChatR2Key(conversationId));
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as R2ConversationPayload;
    return Array.isArray(parsed.messages) ? parsed.messages : [];
  } catch {
    return [];
  }
}

export async function writeConversationToR2(
  conversationId: string,
  messages: R2ChatMessage[]
): Promise<void> {
  if (!isR2Configured()) return;
  const trimmed = messages.slice(-MAX_MESSAGES_PER_ROOM);
  const payload: R2ConversationPayload = {
    conversationId,
    updatedAt: new Date().toISOString(),
    messages: trimmed,
  };
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  await uploadBufferToR2(
    bytes,
    "application/json",
    getChatR2Key(conversationId),
    "no-store"
  );
}

export async function appendConversationMessageToR2(
  conversationId: string,
  message: R2ChatMessage
): Promise<R2ChatMessage[]> {
  const existing = await readConversationFromR2(conversationId);
  const next = [...existing, message];
  await writeConversationToR2(conversationId, next);
  return next;
}

export async function purgeConversationFromR2(
  conversationId: string
): Promise<void> {
  if (!isR2Configured()) return;
  await deleteObjectFromR2(getChatR2Key(conversationId));
}
