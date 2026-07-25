"use client";

import {
  SessionProvider as NextAuthSessionProvider,
  type SessionProviderProps as NextAuthSessionProviderProps,
} from "next-auth/react";

type SessionProviderProps = NextAuthSessionProviderProps;

export function SessionProvider({ children, ...props }: SessionProviderProps) {
  return (
    <NextAuthSessionProvider
      refetchInterval={5 * 60}
      refetchOnWindowFocus
      {...props}
    >
      {children}
    </NextAuthSessionProvider>
  );
}
