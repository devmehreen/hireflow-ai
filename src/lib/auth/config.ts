import { NextAuthOptions } from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import CredentialsProvider from "next-auth/providers/credentials";
import { prisma } from "@/lib/db/prisma";
import { verifyPassword } from "@/lib/auth/password";
import { verifyMFAToken } from "@/lib/auth/mfa";
import { applySessionUpdateToToken } from "@/lib/auth/session-update";
import type { UserRole } from "@prisma/client";

declare module "next-auth" {
  interface Session {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: UserRole;
      organisationId: string;
      organisationName: string;
      mfaEnabled: boolean;
    };
  }

  interface User {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    role: UserRole;
    organisationId: string;
    organisationName: string;
    mfaEnabled: boolean;
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    role: UserRole;
    organisationId: string;
    organisationName: string;
    firstName: string;
    lastName: string;
    mfaEnabled: boolean;
    mfaVerified?: boolean;
  }
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as NextAuthOptions["adapter"],
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days — persistent secure session
    updateAge: 24 * 60 * 60, // refresh session token daily when active
  },
  jwt: {
    maxAge: 30 * 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        mfaToken: { label: "MFA Token", type: "text" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Email and password are required");
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email.toLowerCase() },
          include: { organisation: true },
        });

        if (!user || !user.passwordHash || !user.isActive) {
          throw new Error("Invalid email or password");
        }

        const isValid = await verifyPassword(
          credentials.password,
          user.passwordHash
        );

        if (!isValid) {
          throw new Error("Invalid email or password");
        }

        if (user.mfaEnabled && user.mfaSecret) {
          if (!credentials.mfaToken) {
            throw new Error("MFA_REQUIRED");
          }
          const mfaValid = verifyMFAToken(credentials.mfaToken, user.mfaSecret);
          if (!mfaValid) {
            throw new Error("Invalid MFA token");
          }
        }

        await prisma.user.update({
          where: { id: user.id },
          data: { lastLoginAt: new Date() },
        });

        await prisma.auditLog.create({
          data: {
            organisationId: user.organisationId,
            userId: user.id,
            action: "LOGIN",
            entity: "User",
            entityId: user.id,
          },
        });

        return {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          organisationId: user.organisationId,
          organisationName: user.organisation.name,
          mfaEnabled: user.mfaEnabled,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.organisationId = user.organisationId;
        token.organisationName = user.organisationName;
        token.firstName = user.firstName;
        token.lastName = user.lastName;
        token.mfaEnabled = user.mfaEnabled;
        token.mfaVerified = true;
      }

      if (trigger === "update" && session) {
        applySessionUpdateToToken(token, session);
      }

      return token;
    },
    async session({ session, token }) {
      session.user = {
        id: token.id,
        email: token.email!,
        firstName: token.firstName,
        lastName: token.lastName,
        role: token.role,
        organisationId: token.organisationId,
        organisationName: token.organisationName,
        mfaEnabled: token.mfaEnabled,
      };
      return session;
    },
  },
};
