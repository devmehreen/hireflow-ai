"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Loader2 } from "lucide-react";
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
import { signUpSchema, type SignUpInput } from "@/lib/validations";
import {
  buildInviteLoginUrl,
  buildInvitePagePath,
} from "@/lib/auth/invite-auth";
import { cn } from "@/lib/utils";

interface RegisterFormProps {
  inviteToken?: string;
  inviteEmail?: string;
}

export function RegisterForm({ inviteToken, inviteEmail }: RegisterFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const submittingRef = useRef(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SignUpInput>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      fullName: "",
      email: inviteEmail ?? "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(data: SignUpInput) {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setServerError(null);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...data,
          ...(inviteToken ? { inviteToken } : {}),
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result.details) {
          for (const [field, messages] of Object.entries(result.details)) {
            const message = (messages as string[])[0];
            if (message && field in data) {
              setError(field as keyof SignUpInput, { message });
            }
          }
        }
        setServerError(
          result.error ?? "Registration failed. Please try again."
        );
        return;
      }

      const signInResult = await signIn("credentials", {
        email: data.email.toLowerCase(),
        password: data.password,
        redirect: false,
      });

      if (signInResult?.error) {
        const loginUrl = inviteToken
          ? buildInviteLoginUrl(inviteToken, data.email)
          : "/login?registered=true";
        router.push(loginUrl);
        return;
      }

      setSuccess(true);
      router.push(
        inviteToken ? buildInvitePagePath(inviteToken) : "/dashboard"
      );
      router.refresh();
    } catch (err) {
      setServerError(
        err instanceof Error && err.message
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      submittingRef.current = false;
    }
  }

  const disabled = isSubmitting || submittingRef.current;

  if (success) {
    return (
      <Card className="surface-card">
        <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-success/10">
            <CheckCircle2 className="h-7 w-7 text-success" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-semibold">Account created</h2>
            <p className="text-sm text-muted-foreground">
              {inviteToken
                ? "Returning to your invitation…"
                : "Taking you to your dashboard…"}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="surface-card">
      <CardHeader className="space-y-1 text-center">
        <CardTitle className="font-heading text-2xl font-semibold">
          Create account
        </CardTitle>
        <CardDescription>
          {inviteToken
            ? "Create your account to join the invited workspace"
            : "Set up your workspace to explore the platform"}
        </CardDescription>
      </CardHeader>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <CardContent className="space-y-4">
          {serverError && (
            <div
              role="alert"
              className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {serverError}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="fullName">Full name</Label>
            <Input
              id="fullName"
              placeholder="Jane Smith"
              autoComplete="name"
              disabled={disabled}
              className={cn(errors.fullName && "border-destructive")}
              {...register("fullName")}
            />
            {errors.fullName && (
              <p className="text-xs text-destructive">
                {errors.fullName.message}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              type="email"
              placeholder="you@company.com"
              autoComplete="email"
              disabled={disabled || Boolean(inviteEmail)}
              readOnly={Boolean(inviteEmail)}
              className={cn(errors.email && "border-destructive")}
              {...register("email")}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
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

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm password</Label>
            <PasswordInput
              id="confirmPassword"
              placeholder="Repeat your password"
              autoComplete="new-password"
              disabled={disabled}
              className={cn(errors.confirmPassword && "border-destructive")}
              {...register("confirmPassword")}
            />
            {errors.confirmPassword && (
              <p className="text-xs text-destructive">
                {errors.confirmPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={disabled}>
            {disabled ? (
              <>
                <Loader2 className="animate-spin" />
                Creating account…
              </>
            ) : (
              "Create account"
            )}
          </Button>
        </CardContent>
      </form>

      <CardFooter className="flex flex-col gap-4 pt-0">
        <p className="w-full text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            href={
              inviteToken && inviteEmail
                ? buildInviteLoginUrl(inviteToken, inviteEmail)
                : "/login"
            }
            className="font-medium text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>
      </CardFooter>
    </Card>
  );
}
