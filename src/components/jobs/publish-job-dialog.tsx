"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Rocket } from "lucide-react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api/client";
import { toast } from "@/hooks/use-toast";

interface PublishJobDialogProps {
  jobId: string;
}

export function PublishJobDialog({ jobId }: PublishJobDialogProps) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const publishMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/jobs/${jobId}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "OPEN" }),
      }),
    onSuccess: () => {
      toast({ title: "Job published", variant: "success" });
      queryClient.invalidateQueries({ queryKey: ["job", jobId] });
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      setOpen(false);
    },
    onError: () => {
      toast({
        title: "Failed to publish job",
        variant: "destructive",
      });
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button size="sm">
          <Rocket className="h-4 w-4" aria-hidden />
          Publish
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Publish this job?</AlertDialogTitle>
          <AlertDialogDescription>
            The job will become visible as an active vacancy.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={publishMutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            disabled={publishMutation.isPending}
            aria-busy={publishMutation.isPending}
            onClick={() => publishMutation.mutate()}
          >
            {publishMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Publishing…
              </>
            ) : (
              "Publish job"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
