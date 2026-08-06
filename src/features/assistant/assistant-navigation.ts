export const ASSISTANT_RETURN_SOURCE = "assistant" as const;

export type AssistantReturnContext = {
  source: typeof ASSISTANT_RETURN_SOURCE;
  conversationId: string;
};

const CONVERSATION_ID_PATTERN = /^[a-zA-Z0-9_-]{8,64}$/;

export function isValidConversationId(conversationId: string): boolean {
  return CONVERSATION_ID_PATTERN.test(conversationId);
}

export function createConversationId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `conv${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
}

function readSearchParam(
  searchParams:
    | URLSearchParams
    | { get: (key: string) => string | null }
    | Record<string, string | string[] | undefined>,
  key: string
): string | null {
  if ("get" in searchParams && typeof searchParams.get === "function") {
    return searchParams.get(key);
  }

  const value = (searchParams as Record<string, string | string[] | undefined>)[key];
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export function parseAssistantReturnContext(
  searchParams:
    | URLSearchParams
    | { get: (key: string) => string | null }
    | Record<string, string | string[] | undefined>
): AssistantReturnContext | null {
  const from = readSearchParam(searchParams, "from");
  const conversationId = readSearchParam(searchParams, "conversationId");

  if (from !== ASSISTANT_RETURN_SOURCE || !conversationId) {
    return null;
  }

  if (!isValidConversationId(conversationId)) {
    return null;
  }

  return {
    source: ASSISTANT_RETURN_SOURCE,
    conversationId,
  };
}

export function buildAssistantReturnHref(conversationId: string): string {
  if (!isValidConversationId(conversationId)) {
    return "/assistant";
  }

  const params = new URLSearchParams({
    conversationId,
  });
  return `/assistant?${params.toString()}`;
}

export function buildAssistantCandidateProfileHref(
  candidateId: string,
  conversationId: string,
  hash?: string
): string {
  if (!isValidConversationId(conversationId)) {
    return `/candidates/${encodeURIComponent(candidateId)}`;
  }

  const params = new URLSearchParams({
    from: ASSISTANT_RETURN_SOURCE,
    conversationId,
  });
  const base = `/candidates/${encodeURIComponent(candidateId)}?${params.toString()}`;
  if (!hash) return base;
  return `${base}${hash.startsWith("#") ? hash : `#${hash}`}`;
}

export function appendAssistantReturnToCandidateHref(
  href: string,
  conversationId: string
): string {
  if (!isValidConversationId(conversationId)) {
    return href;
  }

  try {
    const url = new URL(href, "http://hireflow.local");
    const segments = url.pathname.split("/").filter(Boolean);
    if (segments[0] !== "candidates" || !segments[1]) {
      return href;
    }

    return buildAssistantCandidateProfileHref(
      segments[1],
      conversationId,
      url.hash || undefined
    );
  } catch {
    return href;
  }
}

export type CandidateProfileBackNavConfig = {
  href: string;
  label: string;
  ariaLabel: string;
  contextLabel: string | null;
  showTextLabel: boolean;
};

export function getCandidateProfileBackNav(
  returnContext: AssistantReturnContext | null
): CandidateProfileBackNavConfig {
  if (returnContext) {
    return {
      href: buildAssistantReturnHref(returnContext.conversationId),
      label: "Back to AI Assistant",
      ariaLabel: "Back to AI Assistant",
      contextLabel: "Opened from AI Assistant",
      showTextLabel: true,
    };
  }

  return {
    href: "/candidates",
    label: "Back to candidates",
    ariaLabel: "Back to candidates",
    contextLabel: null,
    showTextLabel: false,
  };
}
