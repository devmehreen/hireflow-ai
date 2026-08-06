import { NextResponse } from "next/server";

import { requireApiPermission } from "@/lib/api/auth";

import { handleApiError } from "@/lib/api/errors";

import {

  candidateCreateSchema,

  candidateFilterSchema,

} from "@/lib/validations";

import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";

import { applicationRepository } from "@/features/applications/repositories/application-repository";

import { parseCandidateFormData } from "@/features/candidates/form-data";

import {

  candidateNotificationName,

  notifyOrganisationActivity,

} from "@/lib/notifications/activity-notifications";

import { fireActivityNotification } from "@/lib/notifications/fire";



function notifyCandidateCreated(

  organisationId: string,

  actorUserId: string,

  candidate: { id: string; firstName: string; lastName: string },

  options?: { cvAnalysis?: boolean; linkedJobTitle?: string }

) {

  const name = candidateNotificationName(candidate);



  fireActivityNotification(

    notifyOrganisationActivity({

      organisationId,

      actorUserId,

      channel: "APPLICATION_RECEIVED",

      category: "candidate_added",

      title: options?.linkedJobTitle ? "Candidate added to job" : "New candidate added",

      message: options?.linkedJobTitle

        ? `${name} was added and linked to ${options.linkedJobTitle}`

        : `${name} was added to the talent pool`,

      candidateId: candidate.id,

    })

  );



  if (options?.cvAnalysis) {

    fireActivityNotification(

      notifyOrganisationActivity({

        organisationId,

        actorUserId,

        channel: "SYSTEM",

        category: "cv_analysis",

        title: "CV analysis completed",

        message: `AI extracted profile details for ${name}`,

        candidateId: candidate.id,

      })

    );

  }

}



async function createCandidateRecord(

  organisationId: string,

  userId: string,

  data: ReturnType<typeof candidateCreateSchema.parse>,

  file?: { buffer: Buffer; name: string; type: string; size: number },

  parseWithAi = false

) {

  const { jobId, ...candidateData } = data;

  const normalizedJobId = jobId?.trim() ? jobId.trim() : undefined;



  const candidate = file

    ? (

        await candidateRepository.createWithCV(

          organisationId,

          candidateData,

          file,

          userId,

          parseWithAi

        )

      )

    : await candidateRepository.create(organisationId, candidateData, userId);



  if (!normalizedJobId) {

    return { candidate, application: null as null };

  }



  const application = await applicationRepository.create(

    organisationId,

    {

      candidateId: candidate.id,

      jobId: normalizedJobId,

      stage: "APPLIED",

      ...(candidateData.source ? { source: candidateData.source } : {}),

    },

    userId

  );



  return { candidate, application };

}



export async function GET(request: Request) {

  try {

    const auth = await requireApiPermission("VIEW_CANDIDATES");

    if (auth.error) return auth.error;



    const { searchParams } = new URL(request.url);

    const parsed = candidateFilterSchema.safeParse(

      Object.fromEntries(searchParams)

    );



    if (!parsed.success) {

      return NextResponse.json(

        {

          error: "Invalid filter parameters.",

          details: parsed.error.flatten().fieldErrors,

        },

        { status: 400 }

      );

    }



    const result = await candidateRepository.list(

      auth.session.user.organisationId,

      parsed.data

    );



    return NextResponse.json(result);

  } catch (error) {

    return handleApiError(error);

  }

}



export async function POST(request: Request) {

  try {

    const auth = await requireApiPermission("MANAGE_CANDIDATES");

    if (auth.error) return auth.error;



    const contentType = request.headers.get("content-type") ?? "";

    const organisationId = auth.session.user.organisationId;

    const userId = auth.session.user.id;



    if (contentType.includes("multipart/form-data")) {

      const formData = await request.formData();

      const file = formData.get("file");

      const parseWithAi = formData.get("parseWithAi") === "true";



      const fieldData = parseCandidateFormData(formData);



      const parsed = candidateCreateSchema.safeParse(fieldData);

      if (!parsed.success) {

        return NextResponse.json(

          {

            error: "Please check the form and try again.",

            details: parsed.error.flatten().fieldErrors,

          },

          { status: 400 }

        );

      }



      if (file instanceof File) {

        const buffer = Buffer.from(await file.arrayBuffer());

        const { candidate, application } = await createCandidateRecord(

          organisationId,

          userId,

          parsed.data,

          {

            buffer,

            name: file.name,

            type: file.type,

            size: file.size,

          },

          parseWithAi

        );

        notifyCandidateCreated(organisationId, userId, candidate, {

          cvAnalysis: parseWithAi,

          linkedJobTitle: application?.job.title,

        });

        return NextResponse.json({ candidate, application }, { status: 201 });

      }



      const { candidate, application } = await createCandidateRecord(

        organisationId,

        userId,

        parsed.data

      );

      notifyCandidateCreated(organisationId, userId, candidate, {

        linkedJobTitle: application?.job.title,

      });

      return NextResponse.json({ candidate, application }, { status: 201 });

    }



    const body = await request.json();

    const parsed = candidateCreateSchema.safeParse(body);



    if (!parsed.success) {

      return NextResponse.json(

        {

          error: "Please check the form and try again.",

          details: parsed.error.flatten().fieldErrors,

        },

        { status: 400 }

      );

    }



    const { candidate, application } = await createCandidateRecord(

      organisationId,

      userId,

      parsed.data

    );



    notifyCandidateCreated(organisationId, userId, candidate, {

      linkedJobTitle: application?.job.title,

    });



    return NextResponse.json({ candidate, application }, { status: 201 });

  } catch (error) {

    return handleApiError(error);

  }

}

