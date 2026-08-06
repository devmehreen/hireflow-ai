import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AuthLoading } from "@/components/auth/auth-loading";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { getSession } from "@/lib/auth/session";
import {
  extractInviteTokenFromPath,
  inviteEmailsMatch,
  isInviteCallbackUrl,
} from "@/lib/auth/invite-auth";
import { resolveAuthenticatedDestination } from "@/lib/auth/routes";
import { getInvitationPreview } from "@/features/members/invitation-service";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

interface LoginPageProps {
  searchParams: Promise<{
    callbackUrl?: string;
    registered?: string;
    email?: string;
  }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const session = await getSession();
  const params = await searchParams;
  const callbackUrl = params.callbackUrl;

  let inviteToken: string | undefined;
  let inviteEmail: string | undefined;

  if (isInviteCallbackUrl(callbackUrl)) {
    inviteToken = extractInviteTokenFromPath(callbackUrl!) ?? undefined;
    if (inviteToken) {
      try {
        const preview = await getInvitationPreview(inviteToken);
        inviteEmail = preview.email;
      } catch {
        inviteToken = undefined;
      }
    }
  }

  if (session?.user) {
    if (inviteEmail && inviteEmailsMatch(session.user.email, inviteEmail)) {
      redirect(callbackUrl!);
    }

    if (!inviteEmail) {
      redirect(resolveAuthenticatedDestination(callbackUrl));
    }
  }

  const prefilledEmail = params.email ?? inviteEmail;

  return (
    <RedirectIfAuthenticated inviteEmail={inviteEmail}>
      <Suspense fallback={<AuthLoading />}>
        <LoginForm
          prefilledEmail={prefilledEmail}
          inviteToken={inviteToken}
        />
      </Suspense>
    </RedirectIfAuthenticated>
  );
}
