"use client";

import Link from "next/link";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DeleteJobDialog } from "@/components/jobs/delete-job-dialog";
import { PermissionGate } from "@/components/auth/permission-gate";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface JobRowActionsProps {
  jobId: string;
}

export function JobRowActions({ jobId }: JobRowActionsProps) {
  return (
    <PermissionGate permission="EDIT_JOBS">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            aria-label="Job actions"
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem asChild>
            <Link href={`/jobs/${jobId}/edit`} className="flex items-center gap-2">
              <Pencil className="h-4 w-4" aria-hidden />
              Edit
            </Link>
          </DropdownMenuItem>
          <PermissionGate permission="ARCHIVE_JOBS">
            <DropdownMenuSeparator />
            <DeleteJobDialog
              jobId={jobId}
              trigger={
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={(event) => event.preventDefault()}
                >
                  <Trash2 className="mr-2 h-4 w-4" aria-hidden />
                  Delete
                </DropdownMenuItem>
              }
            />
          </PermissionGate>
        </DropdownMenuContent>
      </DropdownMenu>
    </PermissionGate>
  );
}
