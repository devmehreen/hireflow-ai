import { candidateCreateSchema } from "@/lib/validations";

import {

  getApplicationCount,

  getCandidateApplicationDisplay,

} from "@/features/candidates/candidate-application-display";

import {

  assertJobLinkable,

  isJobLinkable,

} from "@/features/applications/linkable-job";



describe("candidateCreateSchema", () => {

  it("allows creating a candidate without a job", () => {

    const result = candidateCreateSchema.safeParse({

      fullName: "Alex Morgan",

      email: "alex@example.com",

      currentStage: "APPLIED",

      skills: [],

    });



    expect(result.success).toBe(true);

    if (result.success) {

      expect(result.data.jobId).toBeUndefined();

    }

  });



  it("allows an optional jobId when linking to an existing job", () => {

    const result = candidateCreateSchema.safeParse({

      fullName: "Alex Morgan",

      email: "alex@example.com",

      jobId: "job-open-1",

      currentStage: "APPLIED",

      skills: [],

    });



    expect(result.success).toBe(true);

  });



  it("rejects arbitrary free-text appliedRole values", () => {

    const result = candidateCreateSchema.safeParse({

      fullName: "Alex Morgan",

      email: "alex@example.com",

      appliedRole: "Senior Engineer",

      currentStage: "APPLIED",

      skills: [],

    });



    expect(result.success).toBe(false);

  });

});



describe("getCandidateApplicationDisplay", () => {

  it("shows Talent pool when there are no applications or legacy role", () => {

    expect(

      getCandidateApplicationDisplay({ appliedRole: null, _count: { applications: 0 } })

    ).toEqual({

      primary: "Talent pool",

    });

  });



  it("shows legacy role text without treating it as an application", () => {

    expect(

      getCandidateApplicationDisplay({

        appliedRole: "Product Manager",

        _count: { applications: 0 },

      })

    ).toEqual({

      primary: "Talent pool",

      secondary: "Legacy role: Product Manager",

      isLegacy: true,

    });

  });



  it("shows the job title for a single application", () => {

    expect(

      getCandidateApplicationDisplay({

        appliedRole: "Legacy role",

        applications: [{ job: { title: "Senior Machine Learning Engineer" } }],

        _count: { applications: 1 },

      })

    ).toEqual({

      primary: "Senior Machine Learning Engineer",

    });

  });



  it("shows an application count for multiple applications", () => {

    expect(

      getCandidateApplicationDisplay({

        appliedRole: "Legacy role",

        applications: [

          { job: { title: "Senior Software Engineer" } },

          { job: { title: "Machine Learning Engineer" } },

        ],

        _count: { applications: 2 },

      })

    ).toEqual({

      primary: "2 applications",

    });

  });



  it("uses Application records as the source of truth over legacy text", () => {

    expect(

      getApplicationCount({

        appliedRole: "Junior Software Engineer",

        _count: { applications: 0 },

      })

    ).toBe(0);



    expect(

      getApplicationCount({

        appliedRole: "Junior Software Engineer",

        _count: { applications: 1 },

      })

    ).toBe(1);

  });

});



describe("linkable jobs", () => {

  it("allows only open jobs to be linked", () => {

    expect(isJobLinkable("OPEN")).toBe(true);

    expect(isJobLinkable("DRAFT")).toBe(false);

    expect(isJobLinkable("CLOSED")).toBe(false);

    expect(isJobLinkable("ARCHIVED")).toBe(false);

  });



  it("blocks inactive jobs server-side", () => {

    expect(() => assertJobLinkable("DRAFT")).toThrow(

      "Only open jobs can accept new applications"

    );

  });

});



jest.mock("@/lib/api/errors", () => ({

  AppError: class AppError extends Error {

    statusCode: number;

    constructor(message: string, statusCode = 400) {

      super(message);

      this.name = "AppError";

      this.statusCode = statusCode;

    }

  },

}));



jest.mock("@/lib/ai/openai", () => ({

  naturalLanguageSearch: jest.fn(),

  compareCandidates: jest.fn(),

  analyzeCandidate: jest.fn(),

}));



jest.mock("@/lib/documents/parser", () => ({

  parseDocument: jest.fn(),

}));



jest.mock("@/lib/storage/index", () => ({

  uploadFile: jest.fn(),

  validateFile: jest.fn(),

  deleteFile: jest.fn(),

}));



jest.mock("@/lib/db/prisma", () => ({

  prisma: {

    candidate: {

      findFirst: jest.fn(),

      create: jest.fn(),

    },

    application: {

      findUnique: jest.fn(),

      create: jest.fn(),

    },

    job: {

      findFirst: jest.fn(),

    },

    $transaction: jest.fn(),

    stageHistory: {

      create: jest.fn(),

    },

  },

}));



import { prisma } from "@/lib/db/prisma";

import { CandidateRepository } from "@/features/candidates/repositories/candidate-repository";

import { applicationRepository } from "@/features/applications/repositories/application-repository";

import { AppError } from "@/lib/api/errors";



describe("CandidateRepository.create", () => {

  const repository = new CandidateRepository();



  beforeEach(() => {

    jest.clearAllMocks();

  });



  it("creates a talent-pool candidate without writing appliedRole", async () => {

    jest.mocked(prisma.candidate.findFirst).mockResolvedValue(null);

    jest.mocked(prisma.candidate.create).mockResolvedValue({

      id: "candidate-1",

      firstName: "Alex",

      lastName: "Morgan",

      email: "alex@example.com",

      appliedRole: null,

    } as never);



    const candidate = await repository.create("org-1", {

      fullName: "Alex Morgan",

      email: "alex@example.com",

      currentStage: "APPLIED",

      skills: [],

    });



    expect(candidate.id).toBe("candidate-1");

    expect(prisma.candidate.create).toHaveBeenCalledWith(

      expect.objectContaining({

        data: expect.not.objectContaining({

          appliedRole: expect.anything(),

        }),

      })

    );

  });

});



describe("applicationRepository.create", () => {

  beforeEach(() => {

    jest.clearAllMocks();

  });



  it("creates an application when a candidate is linked to an open job", async () => {

    jest.mocked(prisma.candidate.findFirst).mockResolvedValue({

      id: "candidate-1",

      organisationId: "org-1",

    } as never);

    jest.mocked(prisma.job.findFirst).mockResolvedValue({

      id: "job-ml",

      organisationId: "org-1",

      title: "Senior Machine Learning Engineer",

      status: "OPEN",

    } as never);

    jest.mocked(prisma.application.findUnique).mockResolvedValue(null);

    jest.mocked(prisma.$transaction).mockImplementation(async (callback) =>

      callback({

        candidate: { update: jest.fn() },

        application: {

          create: jest.fn().mockResolvedValue({

            id: "app-1",

            candidateId: "candidate-1",

            jobId: "job-ml",

            organisationId: "org-1",

            stage: "APPLIED",

            job: { id: "job-ml", title: "Senior Machine Learning Engineer", status: "OPEN" },

          }),

        },

        stageHistory: { create: jest.fn() },

      } as never)

    );



    const application = await applicationRepository.create("org-1", {

      candidateId: "candidate-1",

      jobId: "job-ml",

      stage: "APPLIED",

    });



    expect(application.jobId).toBe("job-ml");

  });



  it("prevents duplicate applications for the same candidate and job", async () => {

    jest.mocked(prisma.candidate.findFirst).mockResolvedValue({ id: "candidate-1" } as never);

    jest.mocked(prisma.job.findFirst).mockResolvedValue({

      id: "job-1",

      status: "OPEN",

    } as never);

    jest.mocked(prisma.application.findUnique).mockResolvedValue({ id: "existing-app" } as never);



    await expect(

      applicationRepository.create("org-1", {

        candidateId: "candidate-1",

        jobId: "job-1",

        stage: "APPLIED",

      })

    ).rejects.toMatchObject({ statusCode: 409 });

  });



  it("rejects inactive jobs", async () => {

    jest.mocked(prisma.candidate.findFirst).mockResolvedValue({ id: "candidate-1" } as never);

    jest.mocked(prisma.job.findFirst).mockResolvedValue({

      id: "job-closed",

      status: "CLOSED",

    } as never);



    await expect(

      applicationRepository.create("org-1", {

        candidateId: "candidate-1",

        jobId: "job-closed",

        stage: "APPLIED",

      })

    ).rejects.toMatchObject({ statusCode: 400 });

  });



  it("rejects linking to another organisation's job", async () => {

    jest.mocked(prisma.candidate.findFirst).mockResolvedValue(null);

    jest.mocked(prisma.job.findFirst).mockResolvedValue(null);



    await expect(

      applicationRepository.create("org-b", {

        candidateId: "candidate-1",

        jobId: "job-1",

        stage: "APPLIED",

      })

    ).rejects.toBeInstanceOf(AppError);

  });

});

