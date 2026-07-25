"use client";

import {
  CreditCard,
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

const PLANS = [
  {
    name: "Starter",
    price: "£49",
    period: "/month",
    features: ["Up to 5 jobs", "500 candidates", "Basic AI screening"],
    current: false,
  },
  {
    name: "Professional",
    price: "£149",
    period: "/month",
    features: ["Unlimited jobs", "5,000 candidates", "Advanced analytics", "Team collaboration"],
    current: true,
  },
  {
    name: "Enterprise",
    price: "Custom",
    period: "",
    features: ["SSO & SAML", "Dedicated support", "Custom integrations", "SLA guarantee"],
    current: false,
  },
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
          <h1 className="text-2xl font-bold tracking-tight">Admin Portal</h1>
          <p className="mt-1 text-muted-foreground">
            Manage users, billing, and platform configuration
          </p>
        </div>

        <Tabs defaultValue="users">
          <TabsList className="glass w-full justify-start overflow-x-auto">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="billing">Billing</TabsTrigger>
            <TabsTrigger value="audit">Audit logs</TabsTrigger>
            <TabsTrigger value="flags">Feature flags</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="mt-6">
            <Card className="glass-card border-white/20 dark:border-gray-700/30">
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
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30">
                        <th className="px-6 py-3 text-left font-medium text-muted-foreground">User</th>
                        <th className="px-6 py-3 text-left font-medium text-muted-foreground">Role</th>
                        <th className="px-6 py-3 text-left font-medium text-muted-foreground">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {MOCK_USERS.map((u) => (
                        <tr key={u.id} className="border-b border-border/40">
                          <td className="px-6 py-4">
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
                          <td className="px-6 py-4">
                            <Badge variant="secondary">{ROLE_LABELS[u.role]}</Badge>
                          </td>
                          <td className="px-6 py-4">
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

          <TabsContent value="billing" className="mt-6">
            <div className="grid gap-6 lg:grid-cols-3">
              {PLANS.map((plan) => (
                <Card
                  key={plan.name}
                  className={`glass-card border-white/20 dark:border-gray-700/30 ${
                    plan.current ? "ring-2 ring-primary" : ""
                  }`}
                >
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle>{plan.name}</CardTitle>
                      {plan.current && <Badge>Current plan</Badge>}
                    </div>
                    <div className="mt-2">
                      <span className="text-3xl font-bold">{plan.price}</span>
                      <span className="text-muted-foreground">{plan.period}</span>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-center gap-2 text-sm text-muted-foreground">
                          <CreditCard className="h-3.5 w-3.5 shrink-0 text-primary" />
                          {f}
                        </li>
                      ))}
                    </ul>
                    {!plan.current && (
                      <Button variant="outline" className="mt-4 w-full">
                        {plan.name === "Enterprise" ? "Contact sales" : "Upgrade"}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="audit" className="mt-6">
            <Card className="glass-card border-white/20 dark:border-gray-700/30">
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
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border/60 py-16 text-center">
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
            <Card className="glass-card border-white/20 dark:border-gray-700/30">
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
                    className="flex items-center justify-between rounded-lg border border-border/60 p-4"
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
