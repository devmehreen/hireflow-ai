import type {
  AssistantAction,
  AssistantCandidateCard,
  AssistantSource,
} from "@/features/assistant/types";
import { isValidConversationId } from "@/features/assistant/assistant-navigation";

export type AssistantConversationTurn = {
  role: "user" | "assistant";
  content: string;
  candidates?: AssistantCandidateCard[];
  sources?: AssistantSource[];
  suggestedActions?: AssistantAction[];
  followUpSuggestions?: string[];
};

export type AssistantConversationSnapshot = {
  id: string;
  userId: string;
  organisationId: string;
  messages: AssistantConversationTurn[];
  scrollTop: number;
  updatedAt: number;
};

const STORAGE_PREFIX = "hireflow-assistant-conversation";

export function getConversationStorageKey(
  userId: string,
  organisationId: string,
  conversationId: string
): string {
  return `${STORAGE_PREFIX}:${userId}:${organisationId}:${conversationId}`;
}

export function canAccessConversation(
  snapshot: AssistantConversationSnapshot,
  userId: string,
  organisationId: string,
  conversationId?: string
): boolean {
  return (
    snapshot.userId === userId &&
    snapshot.organisationId === organisationId &&
    isValidConversationId(snapshot.id) &&
    (conversationId == null || snapshot.id === conversationId)
  );
}

export function saveAssistantConversation(
  snapshot: AssistantConversationSnapshot
): void {
  if (typeof window === "undefined") return;
  if (!isValidConversationId(snapshot.id)) return;

  try {
    window.sessionStorage.setItem(
      getConversationStorageKey(
        snapshot.userId,
        snapshot.organisationId,
        snapshot.id
      ),
      JSON.stringify(snapshot)
    );
  } catch {
    // Ignore quota or privacy mode errors.
  }
}

export function loadAssistantConversation(
  userId: string,
  organisationId: string,
  conversationId: string
): AssistantConversationSnapshot | null {
  if (typeof window === "undefined") return null;
  if (!isValidConversationId(conversationId)) return null;

  try {
    const raw = window.sessionStorage.getItem(
      getConversationStorageKey(userId, organisationId, conversationId)
    );
    if (!raw) return null;

    const parsed = JSON.parse(raw) as AssistantConversationSnapshot;
    if (!canAccessConversation(parsed, userId, organisationId, conversationId)) {
      return null;
    }

    return parsed;
  } catch {
    return null;
  }
}

export function deleteAssistantConversation(
  userId: string,
  organisationId: string,
  conversationId: string
): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.removeItem(
      getConversationStorageKey(userId, organisationId, conversationId)
    );
  } catch {
    // Ignore storage errors.
  }
}
