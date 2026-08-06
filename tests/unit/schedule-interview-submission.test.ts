import {
  resolveSubmissionRequestId,
  shouldIgnoreScheduleSubmit,
} from "@/features/interviews/schedule-interview-submission";

beforeAll(() => {
  let counter = 0;
  Object.defineProperty(globalThis, "crypto", {
    value: {
      randomUUID: jest.fn(() => {
        counter += 1;
        return `11111111-1111-4111-8111-${String(counter).padStart(12, "0")}`;
      }),
    },
    configurable: true,
  });
});

describe("shouldIgnoreScheduleSubmit", () => {
  it("blocks while local submit state is active", () => {
    expect(shouldIgnoreScheduleSubmit(true, false, false)).toBe(true);
  });

  it("blocks while the mutation is pending", () => {
    expect(shouldIgnoreScheduleSubmit(false, true, false)).toBe(true);
  });

  it("blocks when mutate was already called for the current action", () => {
    expect(shouldIgnoreScheduleSubmit(false, false, true)).toBe(true);
  });

  it("allows the first submit attempt", () => {
    expect(shouldIgnoreScheduleSubmit(false, false, false)).toBe(false);
  });
});

describe("resolveSubmissionRequestId", () => {
  it("creates one request id for the first submission attempt", () => {
    const first = resolveSubmissionRequestId(null);
    expect(first.created).toBe(true);
    expect(first.requestId).toMatch(
      /^11111111-1111-4111-8111-[0-9]{12}$/i
    );
  });

  it("reuses the same request id for retries of one submission", () => {
    const first = resolveSubmissionRequestId(null);
    const retry = resolveSubmissionRequestId(first.requestId);

    expect(retry.created).toBe(false);
    expect(retry.requestId).toBe(first.requestId);
  });

  it("creates a new request id only after the prior submission is reset", () => {
    const first = resolveSubmissionRequestId(null);
    const nextSubmission = resolveSubmissionRequestId(null);

    expect(nextSubmission.created).toBe(true);
    expect(nextSubmission.requestId).not.toBe(first.requestId);
  });
});
