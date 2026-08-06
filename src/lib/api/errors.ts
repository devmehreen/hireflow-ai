import { NextResponse } from "next/server";
import { ZodError } from "zod";

export class AppError extends Error {
  constructor(
    message: string,
    public statusCode: number = 400
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function handleApiError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json({ error: error.message }, { status: error.statusCode });
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: "Validation failed", details: error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  console.error("API error:", error);
  const devMessage =
    process.env.NODE_ENV === "development" && error instanceof Error
      ? error.message
      : undefined;
  return NextResponse.json(
    {
      error: devMessage ?? "Something went wrong. Please try again.",
    },
    { status: 500 }
  );
}
