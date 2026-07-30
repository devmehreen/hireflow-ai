"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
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

interface DeleteCandidateDialogProps {
  candidateId: string;
  candidateName: string;
  trigger: ReactNode;
  redirectToList?: boolean;
}

export function DeleteCandidateDialog({
  candidateId,
  candidateName,
  trigger,
  redirectToList = true,
}: DeleteCandidateDialogProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const deleteMutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/candidates/${candidateId}`, { method: "DELETE" }),
    onSuccess: () => {
      toast({ title: "Candidate deleted", variant: "success" });
      queryClient.invalidateQueries({ queryKey: ["candidates"] });
      setOpen(false);
      if (redirectToList) {
        router.push("/candidates");
        router.refresh();
      }
    },
    onError: (err: Error) => {
      toast({
        title: "Failed to delete candidate",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>{trigger}</AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete candidate</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete {candidateName}? This action cannot
            be undone. Any uploaded CV will also be removed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleteMutation.isPending}>
            Cancel
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={deleteMutation.isPending}
            onClick={() => deleteMutation.mutate()}
          >
            {deleteMutation.isPending ? (
              <>
                <Loader2 className="animate-spin" />
                Deleting…
              </>
            ) : (
              "Delete candidate"
            )}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
