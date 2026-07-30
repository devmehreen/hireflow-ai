import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import {
  candidateCreateSchema,
  candidateFilterSchema,
} from "@/lib/validations";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { parseCandidateFormData } from "@/features/candidates/form-data";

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
        const candidate = await candidateRepository.createWithCV(
          organisationId,
          parsed.data,
          {
            buffer,
            name: file.name,
            type: file.type,
            size: file.size,
          },
          userId,
          parseWithAi
        );
        return NextResponse.json({ candidate }, { status: 201 });
      }

      const candidate = await candidateRepository.create(
        organisationId,
        parsed.data,
        userId
      );
      return NextResponse.json({ candidate }, { status: 201 });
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

    const candidate = await candidateRepository.create(
      organisationId,
      parsed.data,
      userId
    );

    return NextResponse.json({ candidate }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
