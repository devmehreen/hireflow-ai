jest.mock("@/lib/api/errors", () => ({
  AppError: class AppError extends Error {
    status: number;
    constructor(message: string, status: number) {
      super(message);
      this.status = status;
    }
  },
}));

jest.mock("@/lib/ai/openai", () => ({
  generateInterviewQuestions: jest.fn(),
}));

jest.mock("@/lib/db/prisma", () => ({
  prisma: {
    application: {
      findFirst: jest.fn(),
    },
    interview: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  },
}));

import { prisma } from "@/lib/db/prisma";
import { InterviewRepository } from "@/features/interviews/repositories/interview-repository";
import { buildInterviewCreateIdempotencyKey } from "@/lib/interviews/idempotency-keys";
import {
  dedupeInterviewsById,
  mergeInterviewsById,
} from "@/lib/interviews/dedupe-interviews";
import {
  areLikelyAccidentalInterviewDuplicates,
  selectInterviewDuplicateToRemove,
} from "@/features/interviews/interview-duplicate-cleanup";

const organisationId = "org-1";
const requestId = "11111111-1111-4111-8111-111111111111";
const createdById = "user-1";

const createInput = {
  requestId,
  applicationId: "application-1",
  title: "Technical interview",
  type: "VIDEO" as const,
  scheduledAt: "2026-08-10T21:36:00.000Z",
  duration: 60,
  location: "Room A",
  meetingUrl: "",
  assigneeId: "assignee-1",
  notes: "Bring portfolio",
};

const createdInterview = {
  id: "interview-1",
  ...createInput,
  status: "SCHEDULED" as const,
  idempotencyKey: buildInterviewCreateIdempotencyKey(organisationId, requestId),
  createdById,
  meetingUrl: null,
  createdAt: new Date("2026-08-06T10:00:00.000Z"),
  updatedAt: new Date("2026-08-06T10:00:00.000Z"),
  application: {
    candidate: { id: "candidate-1", firstName: "Emily", lastName: "Chen" },
    job: { id: "job-1", title: "Engineer", createdById: "owner-1" },
  },
  assignee: { id: "assignee-1", firstName: "Alex", lastName: "Recruiter" },
};

describe("buildInterviewCreateIdempotencyKey", () => {
  it("scopes request ids by organisation", () => {
    expect(buildInterviewCreateIdempotencyKey(organisationId, requestId)).toBe(
      "org-1:11111111-1111-4111-8111-111111111111"
    );
  });
});

describe("dedupeInterviewsById", () => {
  it("returns one item per interview id", () => {
    const interviews = [
      { id: "a", title: "First" },
      { id: "a", title: "Duplicate" },
      { id: "b", title: "Other" },
    ];

    expect(dedupeInterviewsById(interviews)).toEqual([
      { id: "a", title: "First" },
      { id: "b", title: "Other" },
    ]);
  });

  it("merges cached and refetched interviews by id", () => {
    const cached = [{ id: "a", title: "Optimistic" }];
    const refetched = [
      { id: "a", title: "Server" },
      { id: "b", title: "New" },
    ];

    expect(mergeInterviewsById(cached, refetched)).toEqual([
      { id: "a", title: "Server" },
      { id: "b", title: "New" },
    ]);
  });
});

describe("selectInterviewDuplicateToRemove", () => {
  const base = {
    applicationId: "application-1",
    title: "general",
    type: "IN_PERSON",
    status: "SCHEDULED",
    scheduledAt: "2026-08-09T03:05:00.000Z",
    duration: 30,
    location: "London",
    meetingUrl: null,
    notes: "",
    assigneeId: "assignee-1",
  };

  it("keeps the earliest row and removes the later duplicate", () => {
    const duplicate = selectInterviewDuplicateToRemove([
      {
        ...base,
        id: "keep",
        createdById: "user-1",
        createdAt: "2026-08-06T03:05:18.382Z",
        updatedAt: "2026-08-06T03:52:00.289Z",
      },
      {
        ...base,
        id: "remove",
        createdById: "user-2",
        createdAt: "2026-08-06T03:26:38.859Z",
        updatedAt: "2026-08-06T03:36:44.799Z",
      },
    ]);

    expect(duplicate?.id).toBe("remove");
  });

  it("does not remove genuinely separate interviews that only share time and candidate", () => {
    expect(
      selectInterviewDuplicateToRemove([
        {
          ...base,
          id: "first",
          title: "screen",
          createdById: "user-1",
          createdAt: "2026-08-06T03:05:18.382Z",
          updatedAt: "2026-08-06T03:05:18.382Z",
        },
        {
          ...base,
          id: "second",
          title: "final",
          createdById: "user-1",
          createdAt: "2026-08-06T03:26:38.859Z",
          updatedAt: "2026-08-06T03:26:38.859Z",
        },
      ])
    ).toBeNull();
  });

  it("detects accidental duplicates with matching metadata", () => {
    expect(
      areLikelyAccidentalInterviewDuplicates(
        {
          ...base,
          id: "a",
          createdById: "user-1",
          createdAt: "2026-08-06T03:05:18.382Z",
          updatedAt: "2026-08-06T03:05:18.382Z",
        },
        {
          ...base,
          id: "b",
          createdById: "user-2",
          createdAt: "2026-08-06T03:26:38.859Z",
          updatedAt: "2026-08-06T03:36:44.799Z",
        }
      )
    ).toBe(true);
  });
});

describe("InterviewRepository.create idempotency", () => {
  const repository = new InterviewRepository();

  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(prisma.application.findFirst).mockResolvedValue({
      id: createInput.applicationId,
      organisationId,
    } as never);
  });

  it("creates one interview row for a new request id", async () => {
    jest.mocked(prisma.interview.findUnique).mockResolvedValue(null);
    jest.mocked(prisma.interview.create).mockResolvedValue(createdInterview as never);

    const result = await repository.create(createInput, organisationId, createdById);

    expect(result.created).toBe(true);
    expect(prisma.interview.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          idempotencyKey: buildInterviewCreateIdempotencyKey(
            organisationId,
            requestId
          ),
        },
      })
    );
    expect(prisma.interview.create).toHaveBeenCalledTimes(1);
    expect(prisma.interview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          idempotencyKey: buildInterviewCreateIdempotencyKey(
            organisationId,
            requestId
          ),
        }),
      })
    );
  });

  it("returns the existing row when the same request id is replayed", async () => {
    jest.mocked(prisma.interview.findUnique).mockResolvedValue(createdInterview as never);

    const result = await repository.create(createInput, organisationId, createdById);

    expect(result.created).toBe(false);
    expect(result.interview.id).toBe("interview-1");
    expect(prisma.interview.create).not.toHaveBeenCalled();
  });

  it("returns the existing row when a concurrent create hits the unique constraint", async () => {
    jest
      .mocked(prisma.interview.findUnique)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(createdInterview as never);
    jest.mocked(prisma.interview.create).mockRejectedValue({ code: "P2002" });

    const result = await repository.create(createInput, organisationId, createdById);

    expect(result.created).toBe(false);
    expect(result.interview.id).toBe("interview-1");
  });

  it("allows two separate interviews for the same candidate with different request ids", async () => {
    jest.mocked(prisma.interview.findUnique).mockResolvedValue(null);
    jest
      .mocked(prisma.interview.create)
      .mockResolvedValueOnce({ ...createdInterview, id: "interview-1" } as never)
      .mockResolvedValueOnce({
        ...createdInterview,
        id: "interview-2",
        requestId: "22222222-2222-4222-8222-222222222222",
        idempotencyKey: buildInterviewCreateIdempotencyKey(
          organisationId,
          "22222222-2222-4222-8222-222222222222"
        ),
      } as never);

    const first = await repository.create(createInput, organisationId, createdById);
    const second = await repository.create(
      {
        ...createInput,
        requestId: "22222222-2222-4222-8222-222222222222",
        title: "Final interview",
      },
      organisationId,
      createdById
    );

    expect(first.created).toBe(true);
    expect(second.created).toBe(true);
    expect(prisma.interview.create).toHaveBeenCalledTimes(2);
  });
});

describe("InterviewRepository.update", () => {
  const repository = new InterviewRepository();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("updates the same interview row instead of creating a new one", async () => {
    jest.mocked(prisma.interview.findFirst).mockResolvedValue(createdInterview as never);
    jest.mocked(prisma.interview.update).mockResolvedValue({
      ...createdInterview,
      title: "Updated title",
    } as never);

    const updated = await repository.update("interview-1", organisationId, {
      title: "Updated title",
    });

    expect(updated.title).toBe("Updated title");
    expect(prisma.interview.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "interview-1" } })
    );
    expect(prisma.interview.create).not.toHaveBeenCalled();
  });
});

describe("InterviewRepository list deduplication", () => {
  const repository = new InterviewRepository();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("returns one result per interview id even if join data repeats", async () => {
    const duplicateRows = [
      { ...createdInterview, id: "interview-1" },
      { ...createdInterview, id: "interview-1" },
      { ...createdInterview, id: "interview-2", title: "Other" },
    ];

    jest.mocked(prisma.interview.findMany).mockResolvedValue(duplicateRows as never);
    jest.mocked(prisma.interview.count).mockResolvedValue(3 as never);

    const result = await repository.list(organisationId);

    expect(result.interviews).toHaveLength(2);
    expect(result.interviews.map((row) => row.id)).toEqual([
      "interview-1",
      "interview-2",
    ]);
  });
});
