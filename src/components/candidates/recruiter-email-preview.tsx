import { cn } from "@/lib/utils";

interface RecruiterEmailPreviewProps {
  body: string;
  id?: string;
  className?: string;
}

/**
 * Read-only email body preview styled like a mail client message pane.
 * Preserves paragraph breaks (blank lines) and single line breaks within paragraphs.
 */
export function RecruiterEmailPreview({
  body,
  id,
  className,
}: RecruiterEmailPreviewProps) {
  const paragraphs = body.split(/\n\n+/).filter((p) => p.length > 0);

  return (
    <div
      id={id}
      role="region"
      aria-label="Email body preview"
      className={cn(
        "max-h-[min(420px,50vh)] overflow-y-auto rounded-xl border border-border/60",
        "bg-white px-6 py-5 shadow-sm",
        "dark:border-border/50 dark:bg-white",
        className
      )}
    >
      <div className="space-y-4 text-left font-sans">
        {paragraphs.length > 0 ? (
          paragraphs.map((paragraph, index) => (
            <p
              key={index}
              className="whitespace-pre-wrap text-sm leading-[1.7] text-slate-800"
            >
              {paragraph}
            </p>
          ))
        ) : (
          <p className="whitespace-pre-wrap text-sm leading-[1.7] text-slate-800">
            {body}
          </p>
        )}
      </div>
    </div>
  );
}
