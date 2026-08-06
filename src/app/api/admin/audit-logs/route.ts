import { NextResponse } from "next/server";
import { requireApiPermission } from "@/lib/api/auth";
import { handleApiError } from "@/lib/api/errors";
import { listAuditLogs } from "@/features/members/member-service";

export async function GET() {
  try {
    const auth = await requireApiPermission("VIEW_AUDIT_LOGS");
    if (auth.error) return auth.error;

    const logs = await listAuditLogs(auth.session.user.organisationId);

    return NextResponse.json({ logs });
  } catch (error) {
    if (process.env.NODE_ENV === "development") {
      console.error("[api/admin/audit-logs] GET failed:", error);
    } else {
      console.error("[api/admin/audit-logs] GET failed");
    }
    return handleApiError(error);
  }
}
