"use client";

import { useState } from "react";
import { Loader2, UserPlus } from "lucide-react";
import { UserRole } from "@prisma/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RoleBadge } from "@/components/auth/role-badge";
import { RolePermissionSummary } from "@/components/members/role-permission-summary";
import { getInvitableRoles, getRoleDefinition, ROLE_SELECT_CLASSES } from "@/lib/auth/roles";
import { inviteMemberSchema } from "@/lib/validations/members";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import type { InviteMemberResult } from "@/features/members/types";

interface InviteMemberDialogProps {
  actorRole: UserRole;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: (result: InviteMemberResult) => void;
}

export function InviteMemberDialog({
  actorRole,
  open,
  onOpenChange,
  onSuccess,
}: InviteMemberDialogProps) {
  const invitableRoles = getInvitableRoles(actorRole);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<UserRole>(
    invitableRoles[0] ?? UserRole.RECRUITER
  );
  const [department, setDepartment] = useState("");
  const [personalMessage, setPersonalMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [developmentInviteUrl, setDevelopmentInviteUrl] = useState<
    string | null
  >(null);

  function resetForm() {
    setEmail("");
    setRole(invitableRoles[0] ?? UserRole.RECRUITER);
    setDepartment("");
    setPersonalMessage("");
    setFieldErrors({});
    setDevelopmentInviteUrl(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFieldErrors({});
    setDevelopmentInviteUrl(null);

    const parsed = inviteMemberSchema.safeParse({
      email,
      role,
      department,
      personalMessage,
    });

    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        email: errors.email?.[0] ?? "",
        role: errors.role?.[0] ?? "",
        department: errors.department?.[0] ?? "",
        personalMessage: errors.personalMessage?.[0] ?? "",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const result = await apiFetch<InviteMemberResult>("/api/members", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });

      onSuccess(result);

      if (result.emailSent) {
        toast({
          title: "Invitation sent successfully.",
          variant: "success",
        });
      } else {
        toast({
          title: "Invitation created.",
          description:
            "Email delivery is not configured. Copy the development link below.",
          variant: "success",
        });
        setDevelopmentInviteUrl(result.developmentInviteUrl ?? null);
        return;
      }

      resetForm();
      onOpenChange(false);
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to send invitation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (invitableRoles.length === 0) {
    return null;
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          resetForm();
        }
        onOpenChange(nextOpen);
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Invite member</DialogTitle>
          <DialogDescription>
            Send an invitation to join your organisation workspace.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="invite-email">Email address</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="colleague@company.com"
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
            />
            {fieldErrors.email ? (
              <p className="text-xs text-destructive">{fieldErrors.email}</p>
            ) : null}
          </div>

          <div className="space-y-3">
            <div>
              <Label>Role</Label>
              <p className="mt-1 text-xs text-muted-foreground">
                Roles determine what members can view and manage within your
                HireFlow workspace.
              </p>
            </div>

            <div className="grid gap-2">
              {invitableRoles.map((invitableRole) => {
                const definition = getRoleDefinition(invitableRole);
                const isSelected = role === invitableRole;

                return (
                  <button
                    key={invitableRole}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setRole(invitableRole)}
                    className={cn(
                      "rounded-xl border p-3 text-left transition-colors",
                      isSelected
                        ? cn("ring-2", ROLE_SELECT_CLASSES[definition.color])
                        : "border-border/60 hover:bg-muted/30"
                    )}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <RoleBadge role={invitableRole} />
                      {isSelected ? (
                        <span className="text-xs font-medium text-primary">
                          Selected
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-2 text-sm text-muted-foreground">
                      {definition.inviteSummary}
                    </p>
                  </button>
                );
              })}
            </div>

            {fieldErrors.role ? (
              <p className="text-xs text-destructive">{fieldErrors.role}</p>
            ) : null}
          </div>

          <RolePermissionSummary role={role} />

          <div className="space-y-2">
            <Label htmlFor="invite-department">Department (optional)</Label>
            <Input
              id="invite-department"
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
              placeholder="Talent Acquisition"
              disabled={isSubmitting}
            />
            {fieldErrors.department ? (
              <p className="text-xs text-destructive">{fieldErrors.department}</p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="invite-message">Personal message (optional)</Label>
            <Textarea
              id="invite-message"
              value={personalMessage}
              onChange={(event) => setPersonalMessage(event.target.value)}
              placeholder="Looking forward to working with you on open roles."
              disabled={isSubmitting}
              rows={3}
            />
            {fieldErrors.personalMessage ? (
              <p className="text-xs text-destructive">
                {fieldErrors.personalMessage}
              </p>
            ) : null}
          </div>

          {developmentInviteUrl ? (
            <div className="rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 p-3">
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300">
                Development-only invitation link
              </p>
              <p className="mt-1 break-all text-xs text-muted-foreground">
                {developmentInviteUrl}
              </p>
            </div>
          ) : null}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              {developmentInviteUrl ? "Close" : "Cancel"}
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending…
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Send invitation
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
