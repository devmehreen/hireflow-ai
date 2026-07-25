import Link from "next/link";
import { cn } from "@/lib/utils";

interface LogoProps {
  href?: string;
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  variant?: "default" | "light";
  className?: string;
  onClick?: () => void;
}

const sizes = {
  sm: { mark: "h-8 w-8 text-xs", text: "text-base" },
  md: { mark: "h-9 w-9 text-sm", text: "text-lg" },
  lg: { mark: "h-11 w-11 text-base", text: "text-xl" },
};

export function Logo({
  href = "/",
  size = "md",
  showText = true,
  variant = "default",
  className,
  onClick,
}: LogoProps) {
  const s = sizes[size];
  const isLight = variant === "light";

  const content = (
    <>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center rounded-xl font-heading font-semibold shadow-soft",
          s.mark,
          isLight
            ? "bg-card text-primary"
            : "bg-primary text-primary-foreground"
        )}
      >
        HF
      </div>
      {showText && (
        <div className="flex flex-col">
          <span
            className={cn(
              "font-heading font-semibold tracking-tight",
              s.text,
              isLight ? "text-sidebar-foreground" : "text-foreground"
            )}
          >
            HireFlow AI
          </span>
          {size !== "sm" && (
            <span
              className={cn(
                "text-[11px] leading-tight",
                isLight ? "text-sidebar-foreground/60" : "text-muted-foreground"
              )}
            >
              Applicant Tracking
            </span>
          )}
        </div>
      )}
    </>
  );

  if (href) {
    return (
      <Link href={href} onClick={onClick} className={cn("flex items-center gap-2.5", className)}>
        {content}
      </Link>
    );
  }

  return <div className={cn("flex items-center gap-2.5", className)}>{content}</div>;
}
