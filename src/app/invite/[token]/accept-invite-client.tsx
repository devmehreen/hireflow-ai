"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RoleBadge } from "@/components/auth/role-badge";
import { apiFetch } from "@/lib/api/client";
import {
  buildInviteLoginUrl,
  buildInviteRegisterUrl,
  inviteEmailsMatch,
} from "@/lib/auth/invite-auth";
import { toast } from "@/hooks/use-toast";
import type { InvitationPreview } from "@/features/members/types";

interface AcceptInviteClientProps {
  token: string;
  invitation: InvitationPreview;
}

export function AcceptInviteClient({
  token,
  invitation,
}: AcceptInviteClientProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: session, status, update } = useSession();
  const [isAccepting, setIsAccepting] = useState(false);
  const [isContinuing, setIsContinuing] = useState(false);
  const [accepted, setAccepted] = useState(false);

  const isUnavailable =
    invitation.isAccepted ||
    invitation.isRevoked ||
    invitation.isExpired ||
    invitation.isAlreadyMember;

  async function handleAccept() {
    setIsAccepting(true);
    try {
      await apiFetch("/api/members/invitations/accept", {
        method: "POST",
        body: JSON.stringify({ token }),
      });
      await update({ role: invitation.role });
      setAccepted(true);
      await queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({
        title: "Invitation accepted.",
        description: `Welcome to ${invitation.organisationName}.`,
        variant: "success",
      });
      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to accept invitation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsAccepting(false);
    }
  }

  async function handleContinueWithInvitedEmail() {
    setIsContinuing(true);
    try {
      const destination = invitation.hasExistingAccount
        ? buildInviteLoginUrl(token, invitation.email)
        : buildInviteRegisterUrl(token);
      await signOut({ redirect: false });
      router.push(destination);
      router.refresh();
    } catch {
      toast({
        title: "Unable to switch accounts. Please try again.",
        variant: "destructive",
      });
      setIsContinuing(false);
    }
  }

  if (accepted) {
    return (
      <Card className="surface-card mx-auto max-w-lg">
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <CheckCircle2 className="h-12 w-12 text-success" />
          <div>
            <h2 className="text-xl font-semibold">You&apos;re all set</h2>
            <p className="text-sm text-muted-foreground">
              Redirecting to your dashboard…
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  function renderUnavailableMessage() {
    if (invitation.isAccepted) {
      return "This invitation has already been accepted.";
    }
    if (invitation.isRevoked) {
      return "This invitation has been cancelled.";
    }
    if (invitation.isExpired) {
      return "This invitation has expired. Ask your administrator to send a new one.";
    }
    if (invitation.isAlreadyMember) {
      return "You are already a member of this organisation.";
    }
    return null;
  }

  function renderActions() {
    if (invitation.belongsToOtherOrganisation) {
      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            This email is already linked to another HireFlow workspace. Sign in
            with a different email or contact your administrator for help.
          </p>
          <Button asChild className="w-full" variant="outline">
            <Link href="/login">Go to sign in</Link>
          </Button>
        </div>
      );
    }

    if (status === "loading") {
      return (
        <p className="text-center text-sm text-muted-foreground">
          Checking your session…
        </p>
      );
    }

    if (session?.user) {
      if (inviteEmailsMatch(session.user.email, invitation.email)) {
        return (
          <Button
            className="w-full"
            disabled={isAccepting}
            onClick={handleAccept}
          >
            {isAccepting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Accepting…
              </>
            ) : (
              "Accept invitation"
            )}
          </Button>
        );
      }

      return (
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            You are currently signed in as{" "}
            <span className="font-medium text-foreground">
              {session.user.email}
            </span>
            . This invitation is for{" "}
            <span className="font-medium text-foreground">
              {invitation.email}
            </span>
            .
          </p>
          <Button
            className="w-full"
            disabled={isContinuing}
            onClick={handleContinueWithInvitedEmail}
          >
            {isContinuing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Continuing…
              </>
            ) : (
              "Continue with invited email"
            )}
          </Button>
        </div>
      );
    }

    if (invitation.hasExistingAccount) {
      return (
        <Button asChild className="w-full">
          <Link href={buildInviteLoginUrl(token, invitation.email)}>
            Sign in to accept invitation
          </Link>
        </Button>
      );
    }

    return (
      <Button asChild className="w-full">
        <Link href={buildInviteRegisterUrl(token)}>
          Create account to accept invitation
        </Link>
      </Button>
    );
  }

  return (
    <Card className="surface-card mx-auto max-w-lg">
      <CardHeader className="text-center">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
          <ShieldCheck className="h-6 w-6 text-primary" />
        </div>
        <CardTitle>Join {invitation.organisationName}</CardTitle>
        <CardDescription>
          {invitation.invitedByName} invited you to collaborate on HireFlow AI.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-xl border border-border/60 bg-muted/20 p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Email</span>
            <span className="font-medium">{invitation.email}</span>
          </div>
          <div className="mt-3 flex items-center justify-between gap-3">
            <span className="text-muted-foreground">Role</span>
            <RoleBadge role={invitation.role} />
          </div>
          {invitation.department ? (
            <div className="mt-3 flex items-center justify-between gap-3">
              <span className="text-muted-foreground">Department</span>
              <span className="font-medium">{invitation.department}</span>
            </div>
          ) : null}
        </div>

        {isUnavailable ? (
          <div className="space-y-3">
            <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {renderUnavailableMessage()}
            </div>
            {invitation.isAlreadyMember ? (
              <Button asChild className="w-full">
                <Link href="/dashboard">Go to dashboard</Link>
              </Button>
            ) : null}
          </div>
        ) : (
          renderActions()
        )}
      </CardContent>
    </Card>
  );
}
