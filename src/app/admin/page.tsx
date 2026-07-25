"use client";

import {
  FileText,
  Flag,
  Shield,
  Users,
} from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Badge } from "@/components/ui/badge";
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
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { getInitials } from "@/lib/utils";

const MOCK_USERS = [
  { id: "1", firstName: "Alex", lastName: "Morgan", email: "alex@company.com", role: "OWNER" as const, isActive: true },
  { id: "2", firstName: "Sarah", lastName: "Chen", email: "sarah@company.com", role: "HR_ADMIN" as const, isActive: true },
  { id: "3", firstName: "James", lastName: "Wilson", email: "james@company.com", role: "RECRUITER" as const, isActive: true },
  { id: "4", firstName: "Emma", lastName: "Roberts", email: "emma@company.com", role: "HIRING_MANAGER" as const, isActive: false },
];

const FEATURE_FLAGS = [
  { key: "ai_screening", label: "AI Candidate Screening", description: "Automatic CV parsing and scoring", enabled: true },
  { key: "nl_search", label: "Natural Language Search", description: "AI-powered candidate discovery", enabled: true },
  { key: "slack_integration", label: "Slack Integration", description: "Notifications via Slack", enabled: false },
  { key: "advanced_analytics", label: "Advanced Analytics", description: "Executive dashboards and exports", enabled: true },
  { key: "bulk_import", label: "Bulk CSV Import", description: "Import candidates from spreadsheets", enabled: false },
];

export default function AdminPage() {
  return (
    <DashboardShell title="Admin">
      <div className="space-y-6">
        <div>
          <h1 className="page-heading">Admin Portal</h1>
          <p className="page-subheading">
            Manage users, organisation settings, and platform configuration
          </p>
        </div>

        <Tabs defaultValue="users">
          <TabsList className="w-full justify-start overflow-x-auto rounded-xl bg-muted/50 p-1">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="audit">Audit logs</TabsTrigger>
            <TabsTrigger value="flags">Feature flags</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="mt-6">
            <Card className="surface-card">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Team members
                  </CardTitle>
                  <CardDescription>{MOCK_USERS.length} users in your organisation</CardDescription>
                </div>
                <Button size="sm">Invite user</Button>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Role</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MOCK_USERS.map((u) => (
                        <tr key={u.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <Avatar className="h-8 w-8">
                                <AvatarFallback className="bg-primary/10 text-xs text-primary">
                                  {getInitials(u.firstName, u.lastName)}
                                </AvatarFallback>
                              </Avatar>
                              <div>
                                <p className="font-medium">{u.firstName} {u.lastName}</p>
                                <p className="text-xs text-muted-foreground">{u.email}</p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <Badge variant="secondary">{ROLE_LABELS[u.role]}</Badge>
                          </td>
                          <td>
                            <Badge variant={u.isActive ? "success" : "outline"}>
                              {u.isActive ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="audit" className="mt-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Audit logs
                </CardTitle>
                <CardDescription>
                  Track all actions across your organisation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 py-16 text-center">
                  <Shield className="h-12 w-12 text-muted-foreground" />
                  <p className="mt-4 font-medium">Audit log viewer coming soon</p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    All CREATE, UPDATE, DELETE, LOGIN, and EXPORT actions are being recorded
                    and will be searchable here.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="flags" className="mt-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Flag className="h-5 w-5" />
                  Feature flags
                </CardTitle>
                <CardDescription>
                  Enable or disable platform features for your organisation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {FEATURE_FLAGS.map((flag) => (
                  <div
                    key={flag.key}
                    className="flex items-center justify-between rounded-xl border border-border/60 p-4"
                  >
                    <div>
                      <p className="font-medium">{flag.label}</p>
                      <p className="text-sm text-muted-foreground">{flag.description}</p>
                    </div>
                    <Switch defaultChecked={flag.enabled} />
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </DashboardShell>
  );
}
