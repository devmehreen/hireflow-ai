"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Loader2, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { RoleBadge } from "@/components/auth/role-badge";
import { getInitials } from "@/lib/utils";
import { toast } from "@/hooks/use-toast";
import { profileUpdateSchema } from "@/lib/validations/profile";

export function ProfileSettingsForm() {
  const router = useRouter();
  const { data: session, update } = useSession();
  const user = session?.user;

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [savedFirstName, setSavedFirstName] = useState("");
  const [savedLastName, setSavedLastName] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    firstName?: string;
    lastName?: string;
  }>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFirstName(user.firstName);
    setLastName(user.lastName);
    setSavedFirstName(user.firstName);
    setSavedLastName(user.lastName);
  }, [user?.firstName, user?.lastName, user]);

  const hasChanges = useMemo(() => {
    return (
      firstName.trim() !== savedFirstName || lastName.trim() !== savedLastName
    );
  }, [firstName, lastName, savedFirstName, savedLastName]);

  async function handleSave() {
    if (!user || isSaving || !hasChanges) return;

    setFieldErrors({});

    const parsed = profileUpdateSchema.safeParse({ firstName, lastName });
    if (!parsed.success) {
      const errors = parsed.error.flatten().fieldErrors;
      setFieldErrors({
        firstName: errors.firstName?.[0],
        lastName: errors.lastName?.[0],
      });
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (body.details && typeof body.details === "object") {
          setFieldErrors({
            firstName: body.details.firstName?.[0],
            lastName: body.details.lastName?.[0],
          });
        }
        throw new Error(body.error ?? "Failed to update profile.");
      }

      const updatedFirstName = body.user.firstName as string;
      const updatedLastName = body.user.lastName as string;

      await update({
        firstName: updatedFirstName,
        lastName: updatedLastName,
      });

      setFirstName(updatedFirstName);
      setLastName(updatedLastName);
      setSavedFirstName(updatedFirstName);
      setSavedLastName(updatedLastName);

      router.refresh();

      toast({
        title: "Profile updated successfully.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  if (!user) {
    return null;
  }

  return (
    <Card className="surface-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          User profile
        </CardTitle>
        <CardDescription>Your personal account information</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          <Avatar className="h-16 w-16 ring-2 ring-primary/20">
            <AvatarFallback className="bg-primary/10 text-lg font-bold text-primary">
              {getInitials(firstName, lastName)}
            </AvatarFallback>
          </Avatar>
          <div>
            <p className="text-lg font-semibold">
              {firstName} {lastName}
            </p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
            <RoleBadge role={user.role} className="mt-1" />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              autoComplete="given-name"
              disabled={isSaving}
              aria-invalid={Boolean(fieldErrors.firstName)}
            />
            {fieldErrors.firstName ? (
              <p className="text-xs text-destructive">{fieldErrors.firstName}</p>
            ) : null}
          </div>
          <div className="space-y-2">
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              autoComplete="family-name"
              disabled={isSaving}
              aria-invalid={Boolean(fieldErrors.lastName)}
            />
            {fieldErrors.lastName ? (
              <p className="text-xs text-destructive">{fieldErrors.lastName}</p>
            ) : null}
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={user.email}
              readOnly
              aria-readonly
              className="bg-muted/40"
            />
            <p className="text-xs text-muted-foreground">
              Contact support or use account security settings to change your email.
            </p>
          </div>
        </div>

        <Button
          variant="outline"
          onClick={handleSave}
          disabled={!hasChanges || isSaving}
          aria-busy={isSaving}
        >
          {isSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving…
            </>
          ) : (
            "Save changes"
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
