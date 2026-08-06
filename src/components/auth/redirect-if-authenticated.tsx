"use client";

import { Suspense, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthLoading } from "@/components/auth/auth-loading";
import { inviteEmailsMatch } from "@/lib/auth/invite-auth";
import { resolveAuthenticatedDestination } from "@/lib/auth/routes";

interface RedirectIfAuthenticatedProps {
  children: React.ReactNode;
  inviteEmail?: string;
}

function RedirectIfAuthenticatedInner({
  children,
  inviteEmail,
}: RedirectIfAuthenticatedProps) {
  const { data: session, status } = useSession();
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (status !== "authenticated" || !session?.user) return;

    if (
      inviteEmail &&
      !inviteEmailsMatch(session.user.email ?? "", inviteEmail)
    ) {
      return;
    }

    const destination = resolveAuthenticatedDestination(
      searchParams.get("callbackUrl")
    );
    router.replace(destination);
  }, [status, session, router, searchParams, inviteEmail]);

  if (status === "loading") {
    return <AuthLoading />;
  }

  if (
    status === "authenticated" &&
    (!inviteEmail ||
      inviteEmailsMatch(session?.user?.email ?? "", inviteEmail))
  ) {
    return <AuthLoading message="Redirecting to your dashboard…" />;
  }

  return <>{children}</>;
}

export function RedirectIfAuthenticated({
  children,
  inviteEmail,
}: RedirectIfAuthenticatedProps) {
  return (
    <Suspense fallback={<AuthLoading />}>
      <RedirectIfAuthenticatedInner inviteEmail={inviteEmail}>
        {children}
      </RedirectIfAuthenticatedInner>
    </Suspense>
  );
}
