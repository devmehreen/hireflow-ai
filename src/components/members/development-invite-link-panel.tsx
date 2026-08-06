"use client";

import { ExternalLink, Copy, EyeOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { copyTextToClipboard } from "@/lib/clipboard/copy-text";
import { toast } from "@/hooks/use-toast";

interface DevelopmentInviteLinkPanelProps {
  inviteUrl: string;
  onHide: () => void;
}

export function DevelopmentInviteLinkPanel({
  inviteUrl,
  onHide,
}: DevelopmentInviteLinkPanelProps) {
  async function handleCopy() {
    const copied = await copyTextToClipboard(inviteUrl);

    if (copied) {
      toast({
        title: "Invitation link copied.",
        variant: "success",
      });
      return;
    }

    toast({
      title: "Unable to copy automatically.",
      description: "Select the link below and copy it manually.",
      variant: "destructive",
    });
  }

  return (
    <div className="rounded-lg border border-dashed border-amber-500/40 bg-amber-500/5 p-4">
      <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
        Development invitation link
      </p>
      <p className="mt-2 break-all font-mono text-xs text-muted-foreground">
        {inviteUrl}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" type="button" variant="outline" onClick={handleCopy}>
          <Copy className="mr-2 h-4 w-4" />
          Copy link
        </Button>
        <Button size="sm" type="button" variant="outline" asChild>
          <a href={inviteUrl} target="_blank" rel="noreferrer">
            <ExternalLink className="mr-2 h-4 w-4" />
            Open link
          </a>
        </Button>
        <Button size="sm" type="button" variant="ghost" onClick={onHide}>
          <EyeOff className="mr-2 h-4 w-4" />
          Hide
        </Button>
      </div>
    </div>
  );
}
