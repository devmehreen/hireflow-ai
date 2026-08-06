"use client";

import { Fragment, useState } from "react";
import { ChevronDown, ChevronRight, Loader2, Mail, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RoleBadge } from "@/components/auth/role-badge";
import { DevelopmentInviteLinkPanel } from "@/components/members/development-invite-link-panel";
import { formatDate } from "@/lib/utils";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import type {
  PendingInvitation,
  ResendInvitationResult,
} from "@/features/members/types";

interface PendingInvitesListProps {
  invitations: PendingInvitation[];
  onChanged: () => void | Promise<void>;
}

export function PendingInvitesList({
  invitations,
  onChanged,
}: PendingInvitesListProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [devLinkById, setDevLinkById] = useState<Record<string, string>>({});

  async function handleResend(invitationId: string) {
    setBusyId(invitationId);
    try {
      const result = await apiFetch<ResendInvitationResult>(
        `/api/members/invitations/${invitationId}`,
        {
          method: "POST",
        }
      );

      if (result.delivery === "email") {
        toast({
          title: "Invitation resent successfully.",
          variant: "success",
        });
        setExpandedId(null);
        setDevLinkById((current) => {
          const next = { ...current };
          delete next[invitationId];
          return next;
        });
      } else {
        setDevLinkById((current) => ({
          ...current,
          [invitationId]: result.inviteUrl,
        }));
        setExpandedId(invitationId);
        toast({
          title: "Invitation refreshed.",
          variant: "success",
        });
      }

      await onChanged();
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to resend invitation.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  }

  async function handleCancel(invitationId: string) {
    setBusyId(invitationId);
    try {
      await apiFetch(`/api/members/invitations/${invitationId}`, {
        method: "DELETE",
      });
      toast({ title: "Invitation cancelled.", variant: "success" });
      setExpandedId((current) => (current === invitationId ? null : current));
      setDevLinkById((current) => {
        const next = { ...current };
        delete next[invitationId];
        return next;
      });
      await onChanged();
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to cancel invitation.",
        variant: "destructive",
      });
    } finally {
      setBusyId(null);
    }
  }

  function toggleExpanded(invitationId: string) {
    if (!devLinkById[invitationId]) return;
    setExpandedId((current) =>
      current === invitationId ? null : invitationId
    );
  }

  function hideDevelopmentLink(invitationId: string) {
    setExpandedId((current) => (current === invitationId ? null : current));
  }

  function showDevelopmentLink(invitationId: string) {
    if (!devLinkById[invitationId]) return;
    setExpandedId(invitationId);
  }

  if (invitations.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Mail className="h-4 w-4 text-muted-foreground" />
        <h3 className="font-medium">Pending invitations</h3>
        <Badge variant="secondary">{invitations.length}</Badge>
      </div>

      <div className="overflow-x-auto rounded-xl border border-border/60">
        <table className="data-table">
          <thead>
            <tr>
              <th className="w-8" aria-label="Expand development link" />
              <th>Email</th>
              <th>Role</th>
              <th>Department</th>
              <th>Invited</th>
              <th>Expires</th>
              <th className="w-[160px]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {invitations.map((invitation) => {
              const hasDevLink = Boolean(devLinkById[invitation.id]);
              const isExpanded = expandedId === invitation.id && hasDevLink;

              return (
                <Fragment key={invitation.id}>
                  <tr>
                    <td>
                      {hasDevLink ? (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          aria-expanded={isExpanded}
                          aria-label={
                            isExpanded
                              ? "Collapse development invitation link"
                              : "Expand development invitation link"
                          }
                          onClick={() => toggleExpanded(invitation.id)}
                        >
                          {isExpanded ? (
                            <ChevronDown className="h-4 w-4" />
                          ) : (
                            <ChevronRight className="h-4 w-4" />
                          )}
                        </Button>
                      ) : null}
                    </td>
                    <td>
                      <p className="font-medium">{invitation.email}</p>
                      <p className="text-xs text-muted-foreground">
                        Invited by {invitation.invitedBy.firstName}{" "}
                        {invitation.invitedBy.lastName}
                      </p>
                    </td>
                    <td>
                      <RoleBadge role={invitation.role} />
                    </td>
                    <td className="text-muted-foreground">
                      {invitation.department ?? "—"}
                    </td>
                    <td className="text-muted-foreground">
                      {formatDate(invitation.createdAt)}
                    </td>
                    <td className="text-muted-foreground">
                      {formatDate(invitation.expiresAt)}
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        {hasDevLink && !isExpanded ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busyId === invitation.id}
                            onClick={() => showDevelopmentLink(invitation.id)}
                          >
                            Show link
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busyId === invitation.id}
                          onClick={() => handleResend(invitation.id)}
                        >
                          {busyId === invitation.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            "Resend"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busyId === invitation.id}
                          onClick={() => handleCancel(invitation.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                          Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {isExpanded ? (
                    <tr>
                      <td colSpan={7} className="bg-muted/10">
                        <DevelopmentInviteLinkPanel
                          inviteUrl={devLinkById[invitation.id]}
                          onHide={() => hideDevelopmentLink(invitation.id)}
                        />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
