import { Resend } from "resend";

type SendEmailOptions = {
  to: string;
  subject: string;
  html: string;
};

export type SendEmailResult = {
  sent: boolean;
  developmentMessage?: string;
  error?: string;
};

export async function sendEmail(
  options: SendEmailOptions
): Promise<SendEmailResult> {
  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: process.env.EMAIL_FROM ?? "HireFlow AI <noreply@hireflow.ai>",
        to: options.to,
        subject: options.subject,
        html: options.html,
      });
      return { sent: true };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Email delivery failed";
      if (process.env.NODE_ENV === "development") {
        console.error("[sendEmail] Resend delivery failed:", error);
      }
      return { sent: false, error: message };
    }
  }

  if (process.env.NODE_ENV === "development") {
    const developmentMessage = `[dev] Email to ${options.to}: ${options.subject}`;
    console.info(developmentMessage);
    return { sent: false, developmentMessage };
  }

  return { sent: false };
}

export function getAppUrl(): string {
  return process.env.APP_URL ?? process.env.NEXTAUTH_URL ?? "http://localhost:3000";
}

export function buildInvitationUrl(token: string): string {
  return `${getAppUrl()}/invite/${token}`;
}

export function buildMemberInviteEmailHtml(options: {
  inviteeEmail: string;
  organisationName: string;
  invitedByName: string;
  roleLabel: string;
  inviteUrl: string;
  personalMessage?: string;
  expiresInDays: number;
}): string {
  const messageBlock = options.personalMessage
    ? `<p>${options.personalMessage}</p>`
    : "";

  return `
    <p>Hi,</p>
    <p>${options.invitedByName} invited you to join <strong>${options.organisationName}</strong> on HireFlow AI as a <strong>${options.roleLabel}</strong>.</p>
    ${messageBlock}
    <p><a href="${options.inviteUrl}">Accept invitation</a></p>
    <p>This invitation expires in ${options.expiresInDays} day(s) and can only be used once.</p>
    <p>If you were not expecting this invitation, you can ignore this email.</p>
  `;
}
