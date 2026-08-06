import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { hashPassword } from "@/lib/auth/password";
import {
  organisationNameFromUser,
  splitFullName,
} from "@/lib/auth/name";
import { signUpSchema } from "@/lib/validations";
import { registerWithInviteSchema } from "@/lib/validations/members";
import { registerWithInvitation } from "@/features/members/invitation-service";
import { slugify } from "@/lib/utils";

const isDev = process.env.NODE_ENV === "development";

function logRegistrationError(error: unknown, context?: string) {
  if (isDev) {
    console.error(`Registration error${context ? ` (${context})` : ""}:`, error);
    if (error instanceof Error) {
      console.error("  name:", error.name);
      console.error("  message:", error.message);
    }
  } else if (error instanceof Error) {
    console.error("Registration error:", error.message);
  } else {
    console.error("Registration error: unknown error");
  }
}

function registrationErrorResponse(error: unknown): NextResponse {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    logRegistrationError(error, "database initialization failed");

    if (error.message.includes("Environment variable not found: DATABASE_URL")) {
      return NextResponse.json(
        {
          error:
            "Registration is temporarily unavailable. The database is not configured.",
        },
        { status: 503 }
      );
    }

    if (error.message.includes("Can't reach database server")) {
      return NextResponse.json(
        {
          error:
            "Unable to connect to the database. Please ensure PostgreSQL is running and try again.",
        },
        { status: 503 }
      );
    }
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    const target = error.meta?.target;
    if (
      Array.isArray(target)
        ? target.includes("email")
        : String(target).includes("email")
    ) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Try signing in instead.",
        },
        { status: 409 }
      );
    }
  }

  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    (error.code === "P1001" || error.code === "P1000" || error.code === "P1017")
  ) {
    logRegistrationError(error, "database connection failed");
    return NextResponse.json(
      {
        error:
          "Unable to connect to the database. Please try again in a moment.",
      },
      { status: 503 }
    );
  }

  logRegistrationError(error);
  return NextResponse.json(
    { error: "Something went wrong. Please try again." },
    { status: 500 }
  );
}

export async function POST(request: Request) {
  if (!process.env.DATABASE_URL) {
    logRegistrationError(
      new Error("DATABASE_URL environment variable is not set"),
      "missing DATABASE_URL"
    );
    return NextResponse.json(
      {
        error:
          "Registration is temporarily unavailable. The database is not configured.",
      },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();

    if (body.inviteToken) {
      const parsedInvite = registerWithInviteSchema.safeParse(body);

      if (!parsedInvite.success) {
        return NextResponse.json(
          {
            error: "Please check the form and try again.",
            details: parsedInvite.error.flatten().fieldErrors,
          },
          { status: 400 }
        );
      }

      const { user, organisationName } = await registerWithInvitation(
        parsedInvite.data
      );

      return NextResponse.json(
        {
          success: true,
          message: `Account created. Welcome to ${organisationName}.`,
          email: user.email,
        },
        { status: 201 }
      );
    }

    const parsed = signUpSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please check the form and try again.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { fullName, email, password } = parsed.data;
    const { firstName, lastName } = splitFullName(fullName);
    const organisationName = organisationNameFromUser(fullName, email);
    const normalizedEmail = email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existingUser) {
      return NextResponse.json(
        {
          error:
            "An account with this email already exists. Try signing in instead.",
        },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);
    const trialEndsAt = new Date();
    trialEndsAt.setDate(trialEndsAt.getDate() + 14);

    const { user } = await prisma.$transaction(async (tx) => {
      const baseSlug = slugify(organisationName);
      let slug = baseSlug;
      let counter = 0;

      while (await tx.organisation.findUnique({ where: { slug } })) {
        counter++;
        slug = `${baseSlug}-${counter}`;
      }

      const organisation = await tx.organisation.create({
        data: {
          name: organisationName,
          slug,
          trialEndsAt,
        },
      });

      const user = await tx.user.create({
        data: {
          email: normalizedEmail,
          firstName,
          lastName,
          passwordHash,
          role: "OWNER",
          organisationId: organisation.id,
        },
      });

      await tx.auditLog.create({
        data: {
          organisationId: organisation.id,
          userId: user.id,
          action: "CREATE",
          entity: "User",
          entityId: user.id,
          metadata: { event: "registration" },
        },
      });

      return { organisation, user };
    });

    return NextResponse.json(
      {
        success: true,
        message: "Account created successfully.",
        email: user.email,
      },
      { status: 201 }
    );
  } catch (error) {
    return registrationErrorResponse(error);
  }
}
