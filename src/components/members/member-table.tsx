"use client";

import { useState } from "react";
import { Loader2, MoreHorizontal } from "lucide-react";
import { UserRole } from "@prisma/client";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { RoleBadge } from "@/components/auth/role-badge";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import {
  canChangeMemberRole,
  canManageMember,
  getInvitableRoles,
} from "@/features/members/member-permissions";
import { getInitials, formatDate } from "@/lib/utils";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import type { OrganisationMember } from "@/features/members/types";

interface MemberTableProps {
  members: OrganisationMember[];
  actor: {
    id: string;
    role: UserRole;
  };
  showDepartment?: boolean;
  showJoinedDate?: boolean;
  compact?: boolean;
  onChanged: () => void;
}

export function MemberTable({
  members,
  actor,
  showDepartment = true,
  showJoinedDate = true,
  compact = false,
  onChanged,
}: MemberTableProps) {
  const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
  const [roleDialogMember, setRoleDialogMember] =
    useState<OrganisationMember | null>(null);
  const [selectedRole, setSelectedRole] = useState<UserRole | "">("");
  const [confirmAction, setConfirmAction] = useState<{
    member: OrganisationMember;
    action: "deactivate" | "reactivate" | "remove";
  } | null>(null);

  const invitableRoles = getInvitableRoles(actor.role);
  const canSendDevTestNotification =
    process.env.NODE_ENV === "development" &&
    (actor.role === UserRole.OWNER || actor.role === UserRole.HR_ADMIN);

  async function sendDevTestNotification(memberId: string) {
    setBusyMemberId(memberId);
    try {
      await apiFetch(`/api/members/${memberId}/test-notification`, {
        method: "POST",
      });
      toast({
        title: "Test notification sent",
        description: "The selected member should see it in their notification bell.",
        variant: "success",
      });
    } catch (error) {
      toast({
        title: "Failed to send test notification",
        description:
          error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusyMemberId(null);
    }
  }

  async function patchMember(
    memberId: string,
    data: Record<string, unknown>,
    successMessage: string
  ) {
    setBusyMemberId(memberId);
    try {
      await apiFetch(`/api/members/${memberId}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      });
      toast({ title: successMessage, variant: "success" });
      onChanged();
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to update member. Please try again.",
        variant: "destructive",
      });
    } finally {
      setBusyMemberId(null);
    }
  }

  async function handleRoleChange() {
    if (!roleDialogMember || !selectedRole) return;
    await patchMember(
      roleDialogMember.id,
      { role: selectedRole },
      "Member role updated."
    );
    setRoleDialogMember(null);
    setSelectedRole("");
  }

  async function handleConfirmAction() {
    if (!confirmAction) return;

    if (confirmAction.action === "remove") {
      setBusyMemberId(confirmAction.member.id);
      try {
        await apiFetch(`/api/members/${confirmAction.member.id}`, {
          method: "DELETE",
        });
        toast({ title: "Member removed.", variant: "success" });
        onChanged();
      } catch (error) {
        toast({
          title:
            error instanceof Error
              ? error.message
              : "Failed to remove member. Please try again.",
          variant: "destructive",
        });
      } finally {
        setBusyMemberId(null);
      }
    } else {
      await patchMember(
        confirmAction.member.id,
        { isActive: confirmAction.action === "reactivate" },
        confirmAction.action === "reactivate"
          ? "Member reactivated."
          : "Member deactivated."
      );
    }

    setConfirmAction(null);
  }

  if (members.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-border/60 px-6 py-12 text-center">
        <p className="font-medium">No team members found</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Invite recruiters and hiring managers to collaborate.
        </p>
      </div>
    );
  }

  const showEmptyCollaboratorsMessage =
    members.length === 1 && members[0]?.role === UserRole.OWNER;

  return (
    <>
      {showEmptyCollaboratorsMessage ? (
        <div className="mb-4 rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          No other team members yet. Invite recruiters and hiring managers to
          collaborate.
        </div>
      ) : null}

      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Role</th>
              {!compact && showDepartment ? <th>Department</th> : null}
              <th>Status</th>
              {!compact && showJoinedDate ? <th>Joined</th> : null}
              <th className="w-[80px]">Actions</th>
            </tr>
          </thead>
          <tbody>
            {members.map((member) => {
              const manageable = canManageMember(actor, member);
              const roleOptions = invitableRoles.filter((role) =>
                canChangeMemberRole(actor, member, role)
              );

              return (
                <tr key={member.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      <Avatar className={compact ? "h-8 w-8" : "h-9 w-9"}>
                        <AvatarFallback className="bg-emerald/10 text-xs font-semibold text-emerald">
                          {getInitials(member.firstName, member.lastName)}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="font-medium">
                          {member.firstName} {member.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {member.email}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td>
                    <RoleBadge role={member.role} />
                  </td>
                  {!compact && showDepartment ? (
                    <td className="text-muted-foreground">
                      {member.department ?? "—"}
                    </td>
                  ) : null}
                  <td>
                    <Badge variant={member.isActive ? "success" : "outline"}>
                      {member.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  {!compact && showJoinedDate ? (
                    <td className="text-muted-foreground">
                      {formatDate(member.createdAt)}
                    </td>
                  ) : null}
                  <td>
                    {manageable ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            disabled={busyMemberId === member.id}
                            aria-label={`Actions for ${member.firstName} ${member.lastName}`}
                          >
                            {busyMemberId === member.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <MoreHorizontal className="h-4 w-4" />
                            )}
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {roleOptions.length > 0 ? (
                            <DropdownMenuItem
                              onClick={() => {
                                setRoleDialogMember(member);
                                setSelectedRole(member.role);
                              }}
                            >
                              Change role
                            </DropdownMenuItem>
                          ) : null}
                          {canSendDevTestNotification &&
                          member.id !== actor.id &&
                          member.isActive ? (
                            <DropdownMenuItem
                              onClick={() => void sendDevTestNotification(member.id)}
                            >
                              Send test notification
                            </DropdownMenuItem>
                          ) : null}
                          {member.isActive ? (
                            <DropdownMenuItem
                              onClick={() =>
                                setConfirmAction({
                                  member,
                                  action: "deactivate",
                                })
                              }
                            >
                              Deactivate
                            </DropdownMenuItem>
                          ) : (
                            <DropdownMenuItem
                              onClick={() =>
                                setConfirmAction({
                                  member,
                                  action: "reactivate",
                                })
                              }
                            >
                              Reactivate
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onClick={() =>
                              setConfirmAction({
                                member,
                                action: "remove",
                              })
                            }
                          >
                            Remove member
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <span className="text-xs text-muted-foreground">—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Dialog
        open={Boolean(roleDialogMember)}
        onOpenChange={(open) => {
          if (!open) {
            setRoleDialogMember(null);
            setSelectedRole("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change role</DialogTitle>
            <DialogDescription>
              Update the workspace role for {roleDialogMember?.firstName}{" "}
              {roleDialogMember?.lastName}.
            </DialogDescription>
          </DialogHeader>
          <Select
            value={selectedRole}
            onValueChange={(value) => setSelectedRole(value as UserRole)}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select role" />
            </SelectTrigger>
            <SelectContent>
              {roleDialogMember
                ? getInvitableRoles(actor.role)
                    .filter((role) =>
                      canChangeMemberRole(actor, roleDialogMember, role)
                    )
                    .map((role) => (
                      <SelectItem key={role} value={role}>
                        {ROLE_LABELS[role]}
                      </SelectItem>
                    ))
                : null}
            </SelectContent>
          </Select>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setRoleDialogMember(null);
                setSelectedRole("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleRoleChange}
              disabled={!selectedRole || busyMemberId === roleDialogMember?.id}
            >
              Save role
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={Boolean(confirmAction)}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirmAction?.action === "remove"
                ? "Remove member?"
                : confirmAction?.action === "deactivate"
                  ? "Deactivate member?"
                  : "Reactivate member?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirmAction?.action === "remove"
                ? `${confirmAction.member.firstName} ${confirmAction.member.lastName} will lose access to this workspace immediately.`
                : confirmAction?.action === "deactivate"
                  ? `${confirmAction.member.firstName} ${confirmAction.member.lastName} will be unable to sign in until reactivated.`
                  : `${confirmAction?.member.firstName} ${confirmAction?.member.lastName} will regain access to this workspace.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busyMemberId === confirmAction?.member.id}>
              Cancel
            </AlertDialogCancel>
            <Button
              variant={
                confirmAction?.action === "remove" ? "destructive" : "default"
              }
              disabled={busyMemberId === confirmAction?.member.id}
              onClick={handleConfirmAction}
            >
              {busyMemberId === confirmAction?.member.id ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : confirmAction?.action === "remove" ? (
                "Remove member"
              ) : confirmAction?.action === "deactivate" ? (
                "Deactivate"
              ) : (
                "Reactivate"
              )}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
