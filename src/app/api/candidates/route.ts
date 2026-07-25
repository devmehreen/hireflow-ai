import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { candidateFilterSchema } from "@/lib/validations";
import { candidateRepository } from "@/features/candidates/repositories/candidate-repository";
import { z } from "zod";

const createCandidateSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  source: z.string().optional(),
  tags: z.array(z.string()).optional(),
});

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
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const tags = parsed.data.tags
      ? parsed.data.tags.split(",").map((t) => t.trim()).filter(Boolean)
      : undefined;

    const result = await candidateRepository.list(
      auth.session.user.organisationId,
      { ...parsed.data, tags }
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

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");

      const fieldData = {
        firstName: String(formData.get("firstName") ?? ""),
        lastName: String(formData.get("lastName") ?? ""),
        email: formData.get("email") ? String(formData.get("email")) : undefined,
        phone: formData.get("phone") ? String(formData.get("phone")) : undefined,
        source: formData.get("source") ? String(formData.get("source")) : undefined,
        tags: formData.get("tags")
          ? String(formData.get("tags")).split(",").map((t) => t.trim())
          : undefined,
      };

      if (file instanceof File) {
        const buffer = Buffer.from(await file.arrayBuffer());
        const candidate = await candidateRepository.createWithCV(
          organisationId,
          fieldData,
          {
            buffer,
            name: file.name,
            type: file.type,
            size: file.size,
          }
        );
        return NextResponse.json({ candidate }, { status: 201 });
      }

      const parsed = createCandidateSchema.safeParse(fieldData);
      if (!parsed.success) {
        return NextResponse.json(
          { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
          { status: 400 }
        );
      }

      const candidate = await candidateRepository.create(
        organisationId,
        parsed.data
      );
      return NextResponse.json({ candidate }, { status: 201 });
    }

    const body = await request.json();
    const parsed = createCandidateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const candidate = await candidateRepository.create(
      organisationId,
      parsed.data
    );

    return NextResponse.json({ candidate }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
