"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { loginSchema, type LoginInput } from "@/lib/validations";
import {
  buildInvitePagePath,
  buildInviteRegisterUrl,
} from "@/lib/auth/invite-auth";
import { resolveAuthenticatedDestination } from "@/lib/auth/routes";
import { cn } from "@/lib/utils";

interface LoginFormProps {
  prefilledEmail?: string;
  inviteToken?: string;
}

export function LoginForm({ prefilledEmail, inviteToken }: LoginFormProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = resolveAuthenticatedDestination(
    searchParams.get("callbackUrl") ??
      (inviteToken ? buildInvitePagePath(inviteToken) : null)
  );
  const registered = searchParams.get("registered") === "true";
  const lockedEmail = Boolean(prefilledEmail && inviteToken);
  const [showMfa, setShowMfa] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: prefilledEmail ?? "",
      password: "",
      mfaToken: "",
    },
  });

  async function onSubmit(data: LoginInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    try {
      const result = await signIn("credentials", {
        email: data.email.toLowerCase(),
        password: data.password,
        mfaToken: data.mfaToken || undefined,
        redirect: false,
      });

      if (result?.error) {
        if (result.error === "MFA_REQUIRED") {
          setShowMfa(true);
          setServerError(null);
          return;
        }

        if (result.error.includes("MFA")) {
          setShowMfa(true);
          setServerError(
            result.error === "Invalid MFA token"
              ? "Invalid authentication code. Please try again."
              : "Authentication failed. Please try again."
          );
          return;
        }

        setServerError("Incorrect email or password. Please try again.");
        return;
      }

      router.push(callbackUrl);
      router.refresh();
    } catch {
      setServerError("Something went wrong. Please try again.");
    } finally {
      submittingRef.current = false;
    }
  }

  const disabled = isSubmitting || submittingRef.current;

  return (
    <Card className="surface-card">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="font-heading text-2xl font-semibold">
          {inviteToken ? "Sign in to accept invitation" : "Welcome back"}
        </CardTitle>
        <CardDescription>
          {inviteToken
            ? "Sign in with the email address that received the invitation"
            : "Sign in to your HireFlow AI workspace"}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {registered && (
            <div
              role="status"
              className="flex items-start gap-3 rounded-lg border border-emerald/30 bg-emerald/10 px-4 py-3 text-sm text-emerald"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Your account was created successfully. Sign in to continue.
              </p>
            </div>
          )}

          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          {showMfa && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3">
              <div className="flex items-center gap-2 text-sm font-medium text-primary">
                <ShieldCheck className="h-4 w-4" />
                Two-factor authentication required
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Enter the 6-digit code from your authenticator app.
              </p>
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              autoComplete="email"
              disabled={disabled || lockedEmail}
              readOnly={lockedEmail}
              className={cn(errors.email && "border-destructive")}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password">Password</Label>
              <Link
                href="/forgot-password"
                className="text-xs text-primary hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              disabled={disabled}
              className={cn(errors.password && "border-destructive")}
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-destructive">
                {errors.password.message}
              </p>
            )}
          </div>

          {showMfa && (
            <div className="space-y-2">
              <Label htmlFor="mfaToken">Authentication code</Label>
              <Input
                id="mfaToken"
                type="text"
                inputMode="numeric"
                placeholder="000000"
                autoComplete="one-time-code"
                maxLength={6}
                disabled={disabled}
                className={cn(
                  "tracking-widest",
                  errors.mfaToken && "border-destructive"
                )}
                {...register("mfaToken")}
              />
              {errors.mfaToken && (
                <p className="text-xs text-destructive">
                  {errors.mfaToken.message}
                </p>
              )}
            </div>
          )}

          <Button type="submit" className="w-full" disabled={disabled}>
            {disabled ? (
              <>
                <Loader2 className="animate-spin" />
                Signing in…
              </>
            ) : (
              "Sign in"
            )}
          </Button>
        </CardContent>
      </form>

      <CardFooter className="flex flex-col gap-4 pt-0">
        {!inviteToken ? (
          <p className="w-full text-center text-sm text-muted-foreground">
            Don&apos;t have an account?{" "}
            <Link
              href="/register"
              className="font-medium text-primary hover:underline"
            >
              Create account
            </Link>
          </p>
        ) : (
          <p className="w-full text-center text-sm text-muted-foreground">
            Need a new account for this invitation?{" "}
            <Link
              href={buildInviteRegisterUrl(inviteToken)}
              className="font-medium text-primary hover:underline"
            >
              Create account
            </Link>
          </p>
        )}
      </CardFooter>
    </Card>
  );
}
