import { FileText, Shield } from "lucide-react";
import { requirePermission } from "@/lib/auth/session";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { AdminUsersPanel } from "@/components/admin/admin-users-panel";
import { AuditLogList } from "@/components/admin/audit-log-list";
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

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await requirePermission("VIEW_AUDIT_LOGS");

  return (
    <DashboardShell title="Admin">
      <div className="space-y-6">
        <div>
          <h1 className="page-heading">Admin Portal</h1>
          <p className="page-subheading">
            Owner and admin controls for member access and security activity
          </p>
        </div>

        <Tabs defaultValue="users">
          <TabsList className="w-full justify-start overflow-x-auto rounded-xl bg-muted/50 p-1">
            <TabsTrigger value="users">Users</TabsTrigger>
            <TabsTrigger value="audit">Audit logs</TabsTrigger>
          </TabsList>

          <TabsContent value="users" className="mt-6">
            <AdminUsersPanel
              actor={{
                id: session.user.id,
                role: session.user.role,
              }}
            />
          </TabsContent>

          <TabsContent value="audit" className="mt-6">
            <Card className="surface-card">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-5 w-5" />
                  Audit logs
                </CardTitle>
                <CardDescription>
                  Track security and administration activity across your
                  organisation
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AuditLogList />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Card className="surface-card border-dashed">
          <CardContent className="flex items-start gap-3 py-4">
            <Shield className="mt-0.5 h-5 w-5 text-muted-foreground" />
            <div>
              <p className="font-medium">Everyday team management</p>
              <p className="text-sm text-muted-foreground">
                Use the Team page for invitations, pending invites, departments,
                and day-to-day membership workflows.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
