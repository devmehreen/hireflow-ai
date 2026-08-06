"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Building2, Loader2 } from "lucide-react";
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
import { toast } from "@/hooks/use-toast";
import { organisationNameUpdateSchema } from "@/lib/validations/organisation";

export function OrganisationSettingsForm() {
  const router = useRouter();
  const { data: session, update } = useSession();

  const [name, setName] = useState("");
  const [savedName, setSavedName] = useState("");
  const [fieldError, setFieldError] = useState<string | undefined>();
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!session?.user) return;
    setName(session.user.organisationName);
    setSavedName(session.user.organisationName);
  }, [session?.user?.organisationName, session?.user]);

  const hasChanges = useMemo(() => {
    return name.trim() !== savedName;
  }, [name, savedName]);

  async function handleSave() {
    if (!session?.user || isSaving || !hasChanges) return;

    setFieldError(undefined);

    const parsed = organisationNameUpdateSchema.safeParse({ name });
    if (!parsed.success) {
      setFieldError(parsed.error.flatten().fieldErrors.name?.[0]);
      return;
    }

    setIsSaving(true);

    try {
      const response = await fetch("/api/organisation", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });

      const body = await response.json().catch(() => ({}));

      if (!response.ok) {
        if (body.details?.name?.[0]) {
          setFieldError(body.details.name[0]);
        }
        throw new Error(body.error ?? "Failed to update organisation.");
      }

      const updatedName = body.organisation.name as string;

      await update({ organisationName: updatedName });

      setName(updatedName);
      setSavedName(updatedName);

      router.refresh();

      toast({
        title: "Organisation name updated successfully.",
        variant: "success",
      });
    } catch {
      toast({
        title: "Failed to update organisation. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSaving(false);
    }
  }

  if (!session?.user) {
    return null;
  }

  return (
    <Card className="surface-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Building2 className="h-5 w-5" />
          Organisation
        </CardTitle>
        <CardDescription>
          Workspace name shown in the sidebar, invitations and team pages
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="orgName">Organisation name</Label>
          <Input
            id="orgName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Acme Corp"
            disabled={isSaving}
            aria-invalid={Boolean(fieldError)}
          />
          {fieldError ? (
            <p className="text-xs text-destructive">{fieldError}</p>
          ) : null}
        </div>

        <Button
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
