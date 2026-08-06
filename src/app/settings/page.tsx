"use client";

import { useTheme } from "next-themes";
import {
  Building2,
  Moon,
  ShieldCheck,
  Sun,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { ProfileSettingsForm } from "@/components/settings/profile-settings-form";
import { OrganisationSettingsForm } from "@/components/settings/organisation-settings-form";
import { usePermissions } from "@/hooks/use-permissions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { can } = usePermissions();
  const canManageSettings = can("MANAGE_SETTINGS");

  return (
    <DashboardShell title="Settings">
      <div className="mx-auto max-w-4xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
          <p className="mt-1 text-muted-foreground">
            Manage your organisation, profile, and preferences
          </p>
        </div>

        <Tabs defaultValue="profile">
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="profile">Profile</TabsTrigger>
            {canManageSettings ? (
              <TabsTrigger value="organisation">Organisation</TabsTrigger>
            ) : null}
            {canManageSettings ? (
              <TabsTrigger value="security">Security</TabsTrigger>
            ) : null}
            <TabsTrigger value="appearance">Appearance</TabsTrigger>
          </TabsList>

          <TabsContent value="profile" className="mt-6 space-y-6">
            <ProfileSettingsForm />
          </TabsContent>

          <TabsContent value="organisation" className="mt-6 space-y-6">
            <OrganisationSettingsForm />
          </TabsContent>

          <TabsContent value="security" className="mt-6 space-y-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5" />
                  Multi-factor authentication
                </CardTitle>
                <CardDescription>
                  Add an extra layer of security to your account
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex items-center justify-between rounded-lg border border-border/60 bg-muted/20 p-4">
                  <div>
                    <p className="font-medium">Authenticator app</p>
                    <p className="text-sm text-muted-foreground">
                      Use an app like Google Authenticator or Authy
                    </p>
                  </div>
                  <Switch />
                </div>

                <div className="rounded-lg border border-dashed border-border/60 p-6 text-center">
                  <ShieldCheck className="mx-auto h-10 w-10 text-muted-foreground" />
                  <p className="mt-3 font-medium">Set up MFA</p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Scan the QR code with your authenticator app to enable two-factor authentication
                  </p>
                  <Button className="mt-4" variant="outline">
                    Generate QR code
                  </Button>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="currentPassword">Change password</Label>
                  <Input id="currentPassword" type="password" placeholder="Current password" />
                  <Input type="password" placeholder="New password" className="mt-2" />
                  <Input type="password" placeholder="Confirm new password" className="mt-2" />
                  <Button variant="outline" className="mt-2">
                    Update password
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="appearance" className="mt-6 space-y-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle>Theme preference</CardTitle>
                <CardDescription>Customise how HireFlow AI looks for you</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { value: "light", label: "Light", icon: Sun },
                    { value: "dark", label: "Dark", icon: Moon },
                    { value: "system", label: "System", icon: Building2 },
                  ].map(({ value, label, icon: Icon }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setTheme(value)}
                      className={`flex flex-col items-center gap-2 rounded-xl border p-4 transition-all hover:border-primary/40 ${
                        theme === value
                          ? "border-primary bg-primary/5 ring-2 ring-primary/20"
                          : "border-border/60"
                      }`}
                    >
                      <Icon className="h-6 w-6" />
                      <span className="text-sm font-medium">{label}</span>
                    </button>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}
