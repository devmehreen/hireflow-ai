"use client";

import * as React from "react";
import { Eye, EyeOff } from "lucide-react";
import { Input, type InputProps } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface PasswordInputProps extends Omit<InputProps, "type"> {}

function mergeRefs<T>(
  ...refs: Array<React.Ref<T> | undefined>
): React.RefCallback<T> {
  return (value) => {
    for (const ref of refs) {
      if (!ref) continue;
      if (typeof ref === "function") {
        ref(value);
      } else {
        (ref as React.MutableRefObject<T | null>).current = value;
      }
    }
  };
}

const PasswordInput = React.forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ className, disabled, ...props }, forwardedRef) => {
    const [visible, setVisible] = React.useState(false);

    // react-hook-form passes ref via spread props; merge with any forwarded ref
    const { ref: fieldRef, ...inputProps } = props as PasswordInputProps & {
      ref?: React.Ref<HTMLInputElement>;
    };

    function handleToggle(event: React.MouseEvent<HTMLButtonElement>) {
      event.preventDefault();
      event.stopPropagation();
      setVisible((current) => !current);
    }

    return (
      <div className="relative">
        <Input
          {...inputProps}
          disabled={disabled}
          type={visible ? "text" : "password"}
          className={cn("pr-10", className)}
          ref={mergeRefs(forwardedRef, fieldRef)}
        />
        <button
          type="button"
          disabled={disabled}
          className={cn(
            "absolute right-0 top-0 z-10 inline-flex h-10 w-10 items-center justify-center rounded-xl",
            "text-muted-foreground transition-colors hover:text-foreground",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            "disabled:pointer-events-none disabled:opacity-50"
          )}
          onClick={handleToggle}
          onMouseDown={(event) => event.preventDefault()}
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
        >
          {visible ? (
            <EyeOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Eye className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>
    );
  }
);
PasswordInput.displayName = "PasswordInput";

export { PasswordInput };
