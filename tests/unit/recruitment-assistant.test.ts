import { extractSearchTerms } from "@/features/assistant/recruitment-retrieval";
import {
  buildEmptyOrganisationResponse,
  buildSuggestedActionHref,
  sanitizeAssistantResponse,
} from "@/features/assistant/sanitize-assistant-response";
import { isProtectedRoute } from "@/lib/auth/routes";
import {
  assistantChatRequestSchema,
  recruitmentAssistantResultSchema,
} from "@/lib/validations/assistant";
import type { RetrievedCandidate } from "@/features/assistant/types";

const retrievedCandidate: RetrievedCandidate = {
  id: "candidate-org-a",
  firstName: "James",
  lastName: "Carter",
  currentJobTitle: "Senior Software Engineer",
  yearsOfExperience: 7,
  skills: ["React", "TypeScript", "Node.js"],
  currentStage: "INTERVIEW",
  summary: "Strong full-stack engineer.",
  salaryExpectation: "£90k",
  applications: [
    {
      id: "app-1",
      stage: "INTERVIEW",
      jobTitle: "Frontend Engineer",
      aiScore: 91,
    },
  ],
  jobMatches: [
    {
      jobTitle: "Frontend Engineer",
      matchScore: 95,
      recommendation: "strong_match",
      summary: "Excellent React experience.",
    },
  ],
  interviews: [
    {
      id: "int-1",
      title: "Technical Interview",
      status: "COMPLETED",
      scheduledAt: "2026-01-10T10:00:00.000Z",
      scheduledAtLocal: "Saturday, 10 January 2026 at 10:00",
      rating: 5,
      notes: "Strong communication",
      feedbackSummary: "leadership: demonstrated team mentoring",
    },
  ],
  notes: [],
};

describe("extractSearchTerms", () => {
  it("extracts meaningful skill and role terms", () => {
    expect(extractSearchTerms("Who has AWS experience?")).toEqual(["aws"]);
    expect(extractSearchTerms("Show candidates with Python and SQL")).toEqual([
      "python",
      "sql",
    ]);
  });

  it("removes stop words and short tokens", () => {
    expect(extractSearchTerms("Who is our strongest React developer?")).toContain(
      "react"
    );
    expect(extractSearchTerms("Who is our strongest React developer?")).not.toContain(
      "who"
    );
  });
});

describe("assistantChatRequestSchema", () => {
  it("accepts a message with optional history", () => {
    const parsed = assistantChatRequestSchema.safeParse({
      message: "Who knows React?",
      history: [{ role: "user", content: "Who has AWS?" }],
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects empty messages", () => {
    const parsed = assistantChatRequestSchema.safeParse({ message: " " });
    expect(parsed.success).toBe(false);
  });
});

describe("sanitizeAssistantResponse", () => {
  it("drops candidate ids outside the allowed organisation set", () => {
    const raw = recruitmentAssistantResultSchema.parse({
      answer: "James Carter knows React.",
      candidates: [
        {
          id: "candidate-org-a",
          name: "James Carter",
          skills: ["React"],
        },
        {
          id: "candidate-other-org",
          name: "Foreign Candidate",
          skills: ["React"],
        },
      ],
      sources: [{ type: "cv", label: "James Carter CV" }],
      suggestedActions: [],
      followUpSuggestions: [],
      noEvidence: false,
    });

    const sanitized = sanitizeAssistantResponse(
      raw,
      new Set(["candidate-org-a"]),
      [retrievedCandidate]
    );

    expect(sanitized.candidates).toHaveLength(1);
    expect(sanitized.candidates[0]?.id).toBe("candidate-org-a");
    expect(sanitized.candidates[0]?.matchScore).toBe(95);
  });

  it("returns the no-evidence message when the model flags missing data", () => {
    const raw = recruitmentAssistantResultSchema.parse({
      answer: "Maybe someone knows Rust.",
      candidates: [],
      sources: [],
      suggestedActions: [],
      followUpSuggestions: [],
      noEvidence: true,
    });

    const sanitized = sanitizeAssistantResponse(raw, new Set(), []);
    expect(sanitized.noEvidence).toBe(true);
    expect(sanitized.answer).toContain("couldn't find evidence");
  });

  it("maps suggested actions to safe internal routes only", () => {
    const href = buildSuggestedActionHref(
      {
        type: "open_profile",
        label: "Open profile",
        candidateId: "candidate-org-a",
      },
      new Set(["candidate-org-a"])
    );
    expect(href).toBe("/candidates/candidate-org-a");

    const blocked = buildSuggestedActionHref(
      {
        type: "open_profile",
        label: "Open profile",
        candidateId: "candidate-other-org",
      },
      new Set(["candidate-org-a"])
    );
    expect(blocked).toBeNull();
  });
});

describe("buildEmptyOrganisationResponse", () => {
  it("returns the empty-state copy and starter actions", () => {
    const response = buildEmptyOrganisationResponse();
    expect(response.answer).toContain("doesn't have enough recruitment data");
    expect(response.suggestedActions.some((action) => action.href === "/candidates")).toBe(
      true
    );
  });
});

describe("assistant route protection", () => {
  it("treats /assistant as a protected route", () => {
    expect(isProtectedRoute("/assistant")).toBe(true);
  });
});

describe("follow-up context contract", () => {
  it("preserves prior user and assistant turns in request history", () => {
    const parsed = assistantChatRequestSchema.parse({
      message: "Which one interviewed better?",
      history: [
        { role: "user", content: "Who has AWS?" },
        {
          role: "assistant",
          content: "James Carter and Daniel Brooks have AWS experience.",
        },
      ],
    });

    expect(parsed.history).toHaveLength(2);
    expect(parsed.message).toBe("Which one interviewed better?");
  });
});
