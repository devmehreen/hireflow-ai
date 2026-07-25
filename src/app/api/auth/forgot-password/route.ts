import { NextResponse } from "next/server";
import { Resend } from "resend";
import { prisma } from "@/lib/db/prisma";
import { generateToken } from "@/lib/auth/password";
import { forgotPasswordSchema } from "@/lib/validations";

const RESET_TOKEN_EXPIRY_HOURS = 1;

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = forgotPasswordSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { email } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (user && user.isActive) {
      const resetToken = generateToken(48);
      const resetExpires = new Date();
      resetExpires.setHours(resetExpires.getHours() + RESET_TOKEN_EXPIRY_HOURS);

      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetToken: resetToken,
          passwordResetExpires: resetExpires,
        },
      });

      const appUrl = process.env.APP_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000";
      const resetUrl = `${appUrl}/reset-password?token=${resetToken}`;

      if (process.env.RESEND_API_KEY) {
        const resend = new Resend(process.env.RESEND_API_KEY);
        await resend.emails.send({
          from: process.env.EMAIL_FROM ?? "HireFlow AI <noreply@hireflow.ai>",
          to: normalizedEmail,
          subject: "Reset your HireFlow AI password",
          html: `
            <p>Hi ${user.firstName},</p>
            <p>We received a request to reset your password. Click the link below to choose a new password:</p>
            <p><a href="${resetUrl}">Reset password</a></p>
            <p>This link expires in ${RESET_TOKEN_EXPIRY_HOURS} hour(s). If you didn't request this, you can safely ignore this email.</p>
          `,
        });
      } else if (process.env.NODE_ENV === "development") {
        console.info(`[dev] Password reset link for ${normalizedEmail}: ${resetUrl}`);
      }
    }

    return NextResponse.json({
      success: true,
      message:
        "If an account exists with that email, we've sent password reset instructions.",
    });
  } catch (error) {
    console.error("Forgot password error:", error);
    return NextResponse.json(
      { error: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
