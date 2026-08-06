"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, UserPlus, Users } from "lucide-react";
import { UserRole } from "@prisma/client";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { InviteMemberDialog } from "@/components/members/invite-member-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import { MemberTable } from "@/components/members/member-table";
import { PendingInvitesList } from "@/components/members/pending-invites-list";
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

interface TeamWorkspaceProps {
  actor: {
    id: string;
    role: UserRole;
  };
}

export function TeamWorkspace({ actor }: TeamWorkspaceProps) {
  const [data, setData] = useState<OrganisationMembersPayload | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);

  const loadMembers = useCallback(async (options?: { silent?: boolean }) => {
    if (!options?.silent) {
      setIsLoading(true);
    }
    try {
      const payload = await apiFetch<OrganisationMembersPayload>("/api/members");
      setData(payload);
    } finally {
      if (!options?.silent) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const stats = data?.stats ?? {
    totalMembers: 0,
    activeRecruiters: 0,
    pendingInvites: 0,
  };

  return (
    <DashboardShell title="Team">
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="page-heading">Team</h1>
            <p className="page-subheading">
              Manage recruiters, hiring managers, and organisation access
            </p>
          </div>
          <PermissionGate permission="MANAGE_USERS">
            <Button onClick={() => setInviteOpen(true)}>
              <UserPlus className="mr-2 h-4 w-4" />
              Invite member
            </Button>
          </PermissionGate>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total members", value: stats.totalMembers, icon: Users },
            {
              label: "Active recruiters",
              value: stats.activeRecruiters,
              icon: UserPlus,
            },
            {
              label: "Pending invites",
              value: stats.pendingInvites,
              icon: Mail,
            },
          ].map((stat) => (
            <Card key={stat.label} className="surface-card">
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5">
                  <stat.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-heading font-semibold">
                    {isLoading ? "—" : stat.value}
                  </p>
                  <p className="text-xs text-muted-foreground">{stat.label}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="surface-card">
          <CardHeader>
            <CardTitle>Organisation members</CardTitle>
            <CardDescription>
              People with access to your HireFlow AI workspace
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Loading members…</p>
            ) : (
              <MemberTable
                members={data?.members ?? []}
                actor={actor}
                onChanged={() => loadMembers({ silent: true })}
              />
            )}
          </CardContent>
        </Card>

        {!isLoading && (data?.invitations.length ?? 0) > 0 ? (
          <Card className="surface-card">
            <CardContent className="pt-6">
              <PendingInvitesList
                invitations={data?.invitations ?? []}
                onChanged={() => loadMembers({ silent: true })}
              />
            </CardContent>
          </Card>
        ) : null}
      </div>

      <InviteMemberDialog
        actorRole={actor.role}
        open={inviteOpen}
        onOpenChange={setInviteOpen}
        onSuccess={() => {
          void loadMembers();
        }}
      />
    </DashboardShell>
  );
}
