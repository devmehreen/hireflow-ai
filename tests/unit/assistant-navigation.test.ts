import {
  appendAssistantReturnToCandidateHref,
  ASSISTANT_RETURN_SOURCE,
  buildAssistantCandidateProfileHref,
  buildAssistantReturnHref,
  createConversationId,
  getCandidateProfileBackNav,
  isValidConversationId,
  parseAssistantReturnContext,
} from "@/features/assistant/assistant-navigation";
import {
  canAccessConversation,
  getConversationStorageKey,
  loadAssistantConversation,
  saveAssistantConversation,
  type AssistantConversationSnapshot,
} from "@/features/assistant/conversation-storage";

describe("assistant navigation", () => {
  const conversationId = "abc12345conversation";
  const candidateId = "candidate-aisha";

  it("builds assistant candidate profile links with return context", () => {
    expect(buildAssistantCandidateProfileHref(candidateId, conversationId)).toBe(
      `/candidates/${candidateId}?from=${ASSISTANT_RETURN_SOURCE}&conversationId=${conversationId}`
    );
  });

  it("preserves hash fragments on assistant candidate profile links", () => {
    expect(
      buildAssistantCandidateProfileHref(candidateId, conversationId, "#applications")
    ).toBe(
      `/candidates/${candidateId}?from=${ASSISTANT_RETURN_SOURCE}&conversationId=${conversationId}#applications`
    );
  });

  it("parses valid assistant return context from search params", () => {
    const params = new URLSearchParams({
      from: ASSISTANT_RETURN_SOURCE,
      conversationId,
    });

    expect(parseAssistantReturnContext(params)).toEqual({
      source: ASSISTANT_RETURN_SOURCE,
      conversationId,
    });
  });

  it("rejects invalid or external return destinations", () => {
    expect(
      parseAssistantReturnContext(
        new URLSearchParams({
          from: "https://evil.example",
          conversationId,
        })
      )
    ).toBeNull();

    expect(
      parseAssistantReturnContext(
        new URLSearchParams({
          from: ASSISTANT_RETURN_SOURCE,
          conversationId: "bad id!",
        })
      )
    ).toBeNull();
  });

  it("shows Back to AI Assistant when opened from the assistant", () => {
    const backNav = getCandidateProfileBackNav({
      source: ASSISTANT_RETURN_SOURCE,
      conversationId,
    });

    expect(backNav.label).toBe("Back to AI Assistant");
    expect(backNav.href).toBe(buildAssistantReturnHref(conversationId));
    expect(backNav.contextLabel).toBe("Opened from AI Assistant");
  });

  it("keeps the default candidates back navigation elsewhere", () => {
    const backNav = getCandidateProfileBackNav(null);

    expect(backNav.label).toBe("Back to candidates");
    expect(backNav.href).toBe("/candidates");
    expect(backNav.showTextLabel).toBe(false);
  });

  it("appends assistant context to existing candidate profile action links", () => {
    expect(
      appendAssistantReturnToCandidateHref(
        `/candidates/${candidateId}`,
        conversationId
      )
    ).toBe(buildAssistantCandidateProfileHref(candidateId, conversationId));

    expect(
      appendAssistantReturnToCandidateHref(
        `/candidates/${candidateId}#applications`,
        conversationId
      )
    ).toBe(
      buildAssistantCandidateProfileHref(candidateId, conversationId, "#applications")
    );

    expect(appendAssistantReturnToCandidateHref("/jobs/123", conversationId)).toBe(
      "/jobs/123"
    );
  });
});

describe("assistant conversation storage", () => {
  const userA = "user-a";
  const userB = "user-b";
  const orgA = "org-a";
  const orgB = "org-b";
  const conversationId = "conv1234567890ab";

  const snapshot: AssistantConversationSnapshot = {
    id: conversationId,
    userId: userA,
    organisationId: orgA,
    messages: [
      {
        role: "user",
        content: "Do you have any candidates with administrative experience?",
      },
      {
        role: "assistant",
        content: "Aisha Khan has administrative experience.",
        candidates: [
          {
            id: "candidate-aisha",
            name: "Aisha Khan",
            role: "Office Administrator",
            experience: "5 years",
            skills: ["Administration"],
            stage: "SCREENING",
            matchScore: 88,
            highlight: "Strong admin background",
          },
        ],
      },
    ],
    scrollTop: 240,
    updatedAt: Date.now(),
  };

  beforeEach(() => {
    window.sessionStorage.clear();
  });

  it("stores conversations scoped by user and organisation", () => {
    saveAssistantConversation(snapshot);

    expect(
      loadAssistantConversation(userA, orgA, conversationId)?.messages
    ).toHaveLength(2);
    expect(loadAssistantConversation(userB, orgA, conversationId)).toBeNull();
    expect(loadAssistantConversation(userA, orgB, conversationId)).toBeNull();
  });

  it("restores the exact conversation including cards and scroll position", () => {
    saveAssistantConversation(snapshot);

    const restored = loadAssistantConversation(userA, orgA, conversationId);
    expect(restored?.messages[1]?.candidates?.[0]?.name).toBe("Aisha Khan");
    expect(restored?.scrollTop).toBe(240);
  });

  it("uses distinct storage keys per user and organisation", () => {
    expect(getConversationStorageKey(userA, orgA, conversationId)).toBe(
      `hireflow-assistant-conversation:${userA}:${orgA}:${conversationId}`
    );
    expect(getConversationStorageKey(userB, orgB, conversationId)).not.toBe(
      getConversationStorageKey(userA, orgA, conversationId)
    );
  });

  it("blocks cross-user and cross-organisation access", () => {
    saveAssistantConversation(snapshot);

    expect(canAccessConversation(snapshot, userA, orgA, conversationId)).toBe(true);
    expect(canAccessConversation(snapshot, userB, orgA, conversationId)).toBe(false);
    expect(canAccessConversation(snapshot, userA, orgB, conversationId)).toBe(false);
    expect(loadAssistantConversation(userB, orgA, conversationId)).toBeNull();
    expect(loadAssistantConversation(userA, orgB, conversationId)).toBeNull();
  });

  it("returns null for invalid or missing conversation ids", () => {
    saveAssistantConversation(snapshot);

    expect(loadAssistantConversation(userA, orgA, "bad-id")).toBeNull();
    expect(loadAssistantConversation(userA, orgA, "missing-conversation")).toBeNull();
  });
});

describe("assistant conversation ids", () => {
  it("creates valid conversation ids", () => {
    const id = createConversationId();
    expect(isValidConversationId(id)).toBe(true);
  });
});

describe("assistant profile refresh behaviour", () => {
  it("keeps assistant return context in the profile URL after refresh", () => {
    const conversationId = "convrefresh123456";
    const candidateId = "candidate-aisha";
    const href = buildAssistantCandidateProfileHref(candidateId, conversationId);

    const params = new URL(href, "http://hireflow.local").searchParams;
    expect(parseAssistantReturnContext(params)?.conversationId).toBe(conversationId);
    expect(getCandidateProfileBackNav(parseAssistantReturnContext(params)).label).toBe(
      "Back to AI Assistant"
    );
  });
});
