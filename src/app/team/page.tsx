"use client";

import { Mail, UserPlus, Users } from "lucide-react";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ROLE_LABELS } from "@/lib/auth/permissions";
import { getInitials } from "@/lib/utils";

const TEAM_MEMBERS = [
  { id: "1", firstName: "Alex", lastName: "Morgan", email: "alex@company.com", role: "OWNER" as const, department: "Executive", isActive: true },
  { id: "2", firstName: "Sarah", lastName: "Chen", email: "sarah@company.com", role: "HR_ADMIN" as const, department: "Human Resources", isActive: true },
  { id: "3", firstName: "James", lastName: "Wilson", email: "james@company.com", role: "RECRUITER" as const, department: "Talent Acquisition", isActive: true },
  { id: "4", firstName: "Emma", lastName: "Roberts", email: "emma@company.com", role: "HIRING_MANAGER" as const, department: "Operations", isActive: true },
  { id: "5", firstName: "Michael", lastName: "Torres", email: "michael@company.com", role: "RECRUITER" as const, department: "Talent Acquisition", isActive: false },
];

export default function TeamPage() {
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
          <Button>
            <UserPlus className="mr-2 h-4 w-4" />
            Invite member
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { label: "Total members", value: TEAM_MEMBERS.length, icon: Users },
            { label: "Active recruiters", value: 2, icon: UserPlus },
            { label: "Pending invites", value: 1, icon: Mail },
          ].map((stat) => (
            <Card key={stat.label} className="surface-card">
              <CardContent className="flex items-center gap-4 p-5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/5">
                  <stat.icon className="h-5 w-5 text-primary" />
                </div>
                <div>
                  <p className="text-2xl font-heading font-semibold">{stat.value}</p>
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
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Member</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {TEAM_MEMBERS.map((member) => (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-3">
                          <Avatar className="h-9 w-9">
                            <AvatarFallback className="bg-emerald/10 text-xs font-semibold text-emerald">
                              {getInitials(member.firstName, member.lastName)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="font-medium">
                              {member.firstName} {member.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td>
                        <Badge variant="secondary">{ROLE_LABELS[member.role]}</Badge>
                      </td>
                      <td className="text-muted-foreground">{member.department}</td>
                      <td>
                        <Badge variant={member.isActive ? "success" : "outline"}>
                          {member.isActive ? "Active" : "Inactive"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
