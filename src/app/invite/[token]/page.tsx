import { getInvitationPreview } from "@/features/members/invitation-service";
import { AcceptInviteClient } from "./accept-invite-client";

export const dynamic = "force-dynamic";

type InvitePageProps = {
  params: Promise<{ token: string }>;
};

export default async function InvitePage({ params }: InvitePageProps) {
  const { token } = await params;

  try {
    const invitation = await getInvitationPreview(token);

    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <AcceptInviteClient token={token} invitation={invitation} />
      </div>
    );
  } catch {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
        <div className="max-w-md rounded-2xl border border-border/60 bg-card p-8 text-center">
          <h1 className="text-xl font-semibold">Invitation not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            This invitation link is invalid or may have been removed.
          </p>
        </div>
      </div>
    );
  }
}
