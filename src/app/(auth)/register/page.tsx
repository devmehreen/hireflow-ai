import { redirect } from "next/navigation";
import { RedirectIfAuthenticated } from "@/components/auth/redirect-if-authenticated";
import { getSession } from "@/lib/auth/session";
import { getInvitationPreview } from "@/features/members/invitation-service";
import { RegisterForm } from "./register-form";

export const dynamic = "force-dynamic";

type RegisterPageProps = {
  searchParams: Promise<{ invite?: string }>;
};

export default async function RegisterPage({ searchParams }: RegisterPageProps) {
  const session = await getSession();
  const { invite } = await searchParams;

  if (session?.user) {
    if (invite) {
      redirect(`/invite/${invite}`);
    }
    redirect("/dashboard");
  }

  let inviteEmail: string | undefined;
  let hasExistingAccount = false;

  if (invite) {
    try {
      const preview = await getInvitationPreview(invite);
      if (
        !preview.isAccepted &&
        !preview.isRevoked &&
        !preview.isExpired
      ) {
        inviteEmail = preview.email;
        hasExistingAccount = preview.hasExistingAccount;
      }
    } catch {
      inviteEmail = undefined;
    }
  }

  if (invite && hasExistingAccount) {
    redirect(`/invite/${invite}`);
  }

  return (
    <RedirectIfAuthenticated>
      <RegisterForm inviteToken={invite} inviteEmail={inviteEmail} />
    </RedirectIfAuthenticated>
  );
}
