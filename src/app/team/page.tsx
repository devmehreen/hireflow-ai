import { requirePermission } from "@/lib/auth/session";
import { TeamWorkspace } from "@/components/members/team-workspace";

export const dynamic = "force-dynamic";

export default async function TeamPage() {
  const session = await requirePermission("MANAGE_USERS");

  return (
    <TeamWorkspace
      actor={{
        id: session.user.id,
        role: session.user.role,
      }}
    />
  );
}
