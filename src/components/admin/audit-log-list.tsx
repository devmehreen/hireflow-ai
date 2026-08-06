"use client";

import { useEffect, useState } from "react";
import { Shield } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatDate, formatRelativeTime } from "@/lib/utils";
import { apiFetch } from "@/lib/api/client";

type AuditLogEntry = {
  id: string;
  action: string;
  entity: string;
  entityId: string | null;
  metadata: unknown;
  createdAt: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

export function AuditLogList() {
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadLogs() {
      setIsLoading(true);
      try {
        const response = await apiFetch<{ logs: AuditLogEntry[] }>(
          "/api/admin/audit-logs"
        );
        setLogs(response.logs);
      } finally {
        setIsLoading(false);
      }
    }

    void loadLogs();
  }, []);

  if (isLoading) {
    return <p className="text-sm text-muted-foreground">Loading audit logs…</p>;
  }

  if (logs.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/60 py-16 text-center">
        <Shield className="h-12 w-12 text-muted-foreground" />
        <p className="mt-4 font-medium">No audit activity yet</p>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          Security and administration events will appear here as your team uses
          the platform.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="data-table">
        <thead>
          <tr>
            <th>When</th>
            <th>Action</th>
            <th>Entity</th>
            <th>User</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log.id}>
              <td className="text-muted-foreground">
                <div>{formatRelativeTime(log.createdAt)}</div>
                <div className="text-xs">{formatDate(log.createdAt)}</div>
              </td>
              <td>
                <Badge variant="secondary">{log.action}</Badge>
              </td>
              <td>
                <p className="font-medium">{log.entity}</p>
                {log.entityId ? (
                  <p className="text-xs text-muted-foreground">{log.entityId}</p>
                ) : null}
              </td>
              <td>
                {log.user ? (
                  <div>
                    <p className="font-medium">
                      {log.user.firstName} {log.user.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {log.user.email}
                    </p>
                  </div>
                ) : (
                  <span className="text-muted-foreground">System</span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
