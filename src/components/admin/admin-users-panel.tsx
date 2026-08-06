"use client";

import { useCallback, useEffect, useState } from "react";
import { UserRole } from "@prisma/client";
import { Users } from "lucide-react";
import { MemberTable } from "@/components/members/member-table";
import { InviteMemberDialog } from "@/components/members/invite-member-dialog";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { apiFetch } from "@/lib/api/client";
import type { OrganisationMembersPayload } from "@/features/members/types";

interface AdminUsersPanelProps {
  actor: {
    id: string;
    role: UserRole;
  };
}

export function AdminUsersPanel({ actor }: AdminUsersPanelProps) {
  const [data, setData] = useState<OrganisationMembersPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);

  const loadMembers = useCallback(async () => {
    setIsLoading(true);
    try {
      const payload = await apiFetch<OrganisationMembersPayload>("/api/members");
      setData(payload);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  return (
    <>
      <Card className="surface-card">
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Member access
            </CardTitle>
            <CardDescription>
              {isLoading
                ? "Loading members…"
                : `${data?.stats.totalMembers ?? 0} users in your organisation`}
            </CardDescription>
          </div>
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            Invite user
          </Button>
        </CardHeader>
        <CardContent className="p-0 pb-4">
          {isLoading ? (
            <p className="px-6 text-sm text-muted-foreground">Loading members…</p>
          ) : (
            <div className="px-2">
              <MemberTable
                members={data?.members ?? []}
                actor={actor}
                compact
                showDepartment={false}
                showJoinedDate={false}
                onChanged={loadMembers}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <InviteMemberDialog
        actorRole={actor.role}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onSuccess={() => {
          void loadMembers();
        }}
      />
    </>
  );
}
