export const DUMMY_USERS: Record<string, { id: string; email: string; name: string; role: string; avatar: string; walletAddress?: string; password?: string }> = {
  "tourist@guidebloc.com": {
    id: "dummy-tourist-1",
    email: "tourist@guidebloc.com",
    name: "Alex Tourist",
    role: "TOURIST",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80",
    walletAddress: "0x71C...438F",
    password: "password123",
  },
  "guide@guidebloc.com": {
    id: "dummy-guide-1",
    email: "guide@guidebloc.com",
    name: "Wayan Guide",
    role: "GUIDE",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=100&auto=format&fit=crop&q=80",
    walletAddress: "0x32A...891D",
    password: "password123",
  },
  "admin@guidebloc.com": {
    id: "dummy-admin-1",
    email: "admin@guidebloc.com",
    name: "Admin GuideBloc",
    role: "ADMIN",
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&auto=format&fit=crop&q=80",
    walletAddress: "0x079...12aE",
    password: "password123",
  },
};

import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { cookies } from "next/headers";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      authorization: {
        params: {
          prompt: "select_account",
        },
      },
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error("Please enter both email and password.");
        }

        try {
          const cleanEmail = credentials.email.trim().toLowerCase();

          // Built-in Dummy / Mock Accounts for testing (resolves real DB id when available)
          if (DUMMY_USERS[cleanEmail]) {
            const dummy = DUMMY_USERS[cleanEmail];
            if (credentials.password === dummy.password || credentials.password === "password123") {
              let resolvedId = dummy.id;
              try {
                const dbUser = await prisma.user.findUnique({
                  where: { email: cleanEmail },
                  select: { id: true },
                });
                if (dbUser?.id) resolvedId = dbUser.id;
              } catch {
                // Fallback to dummy.id if DB is offline
              }
              return {
                id: resolvedId,
                email: dummy.email,
                name: dummy.name,
                role: dummy.role,
                avatar: dummy.avatar,
              };
            } else {
              throw new Error("Password demo salah. Gunakan: password123");
            }
          }

          const user = await prisma.user.findFirst({
            where: {
              email: {
                equals: cleanEmail,
                mode: "insensitive",
              },
            },
          });

          if (!user) {
            throw new Error("No account found with this email. Please check your spelling or sign up.");
          }

          if (user.isBlocked) {
            throw new Error("Your account has been suspended by administration.");
          }

          if (!user.password) {
            throw new Error("This account was signed up via Google. Please click 'Continue with Google' to sign in.");
          }

          const isValid = await bcrypt.compare(credentials.password, user.password);
          if (!isValid) {
            throw new Error("Incorrect password. Please verify your password and try again.");
          }

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
            avatar: user.avatar,
          };
        } catch (err: any) {
          console.error("Authorize error:", err.message || err);
          throw err;
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }: any) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
        token.avatar = (user as any).avatar && (user as any).avatar.startsWith("data:") ? null : (user as any).avatar;
        token.guideStatus = (user as any).guideStatus;
        token.walletAddress = (user as any).walletAddress;
      }
      if (trigger === "update" && session) {
        if (session.walletAddress !== undefined) {
          token.walletAddress = session.walletAddress;
        }
        if (session.name !== undefined) token.name = session.name;
        if (session.role !== undefined) token.role = session.role;
        if (session.avatar !== undefined) token.avatar = session.avatar;
      }
      // Fast return for dummy users
      if (token.email && DUMMY_USERS[(token.email as string).trim().toLowerCase()]) {
        const dummy = DUMMY_USERS[(token.email as string).trim().toLowerCase()];
        token.id = dummy.id;
        token.role = dummy.role;
        token.avatar = dummy.avatar;
        token.walletAddress = dummy.walletAddress;
        return token;
      }

      // Always fetch the freshest user role, guideStatus and walletAddress from the database safely
      if (token.email) {
        const cleanEmail = (token.email as string).trim().toLowerCase();
        const masterEmail = (process.env.MASTER_ACCOUNT_EMAIL || "rayhan@guidebloc.com").trim().toLowerCase();
        token.canSwitchRole = Boolean(masterEmail && cleanEmail === masterEmail);
        try {
          const dbUser = await prisma.user.findFirst({
            where: {
              email: {
                equals: cleanEmail,
                mode: "insensitive",
              },
            },
            select: { id: true, name: true, role: true, avatar: true, guideStatus: true, isBlocked: true, walletAddress: true },
          });
          if (dbUser) {
            token.id = dbUser.id;
            token.name = dbUser.name;
            token.role = dbUser.role;
            token.avatar = dbUser.avatar && dbUser.avatar.startsWith("data:") ? null : dbUser.avatar;
            token.guideStatus = dbUser.guideStatus;
            token.isBlocked = dbUser.isBlocked;
            token.walletAddress = dbUser.walletAddress;
          }
        } catch (err) {
          console.warn("JWT db sync error:", err);
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
        (session.user as any).avatar = token.avatar;
        (session.user as any).guideStatus = token.guideStatus;
        (session.user as any).isBlocked = token.isBlocked;
        (session.user as any).walletAddress = token.walletAddress;
        (session.user as any).canSwitchRole = Boolean(token.canSwitchRole);
      }
      return session;
    },
    async signIn({ user, account }) {
      try {
        if (user.email) {
          const cleanEmail = user.email.trim().toLowerCase();
          const dbUser = await prisma.user.findFirst({
            where: {
              email: {
                equals: cleanEmail,
                mode: "insensitive",
              },
            },
          });
          if (dbUser?.isBlocked) {
            return false;
          }
          if (account?.provider === "google") {
            let intentRole: "GUIDE" | "TOURIST" | null = null;
            try {
              const cookieStore = await cookies();
              const rawIntent = cookieStore.get("guidebloc_role_intent")?.value;
              if (rawIntent === "GUIDE" || rawIntent === "TOURIST") {
                intentRole = rawIntent;
              }
            } catch {
              // Ignore if cookies() is unavailable outside request context
            }

            const masterEmail = (process.env.MASTER_ACCOUNT_EMAIL || "rayhan@guidebloc.com").trim().toLowerCase();
            const isMaster = Boolean(masterEmail && cleanEmail === masterEmail);

            if (!dbUser) {
              await prisma.user.create({
                data: {
                  email: cleanEmail,
                  name: user.name || "Google User",
                  avatar: user.image,
                  role: intentRole === "GUIDE" ? "GUIDE" : "TOURIST",
                },
              });
            } else if (
              !isMaster &&
              intentRole &&
              dbUser.role !== "ADMIN" &&
              dbUser.role !== intentRole
            ) {
              // Prevent double-role: an account registered as Guide cannot register as Tourist (and vice versa)
              return `/auth/register?error=RoleMismatch&existing=${dbUser.role}`;
            }
          }
        }
        return true;
      } catch (err) {
        console.error("signIn callback error:", err);
        return true;
      }
    },
    async redirect({ url, baseUrl }) {
      // 1. Explicitly honor guide verification target
      if (url.includes("/auth/verify-guide")) {
        return `${baseUrl}/auth/verify-guide`;
      }
      // 2. Allows relative callback URLs
      if (url.startsWith("/")) {
        return `${baseUrl}${url}`;
      }
      // 3. Allows callback URLs on the same origin
      try {
        const parsed = new URL(url);
        if (
          parsed.origin === baseUrl ||
          parsed.host.includes("localhost") ||
          parsed.host.includes("127.0.0.1") ||
          parsed.host.includes("guidebloc.com")
        ) {
          return url;
        }
      } catch {}
      return baseUrl;
    },
  },
  pages: {
    signIn: "/auth/login",
  },
  ...(process.env.NEXTAUTH_URL?.includes("guidebloc.com")
    ? {
        useSecureCookies: true,
        cookies: {
          sessionToken: {
            name: "__Secure-next-auth.session-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: ".guidebloc.com",
            },
          },
          callbackUrl: {
            name: "__Secure-next-auth.callback-url",
            options: {
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: ".guidebloc.com",
            },
          },
          csrfToken: {
            name: "__Secure-next-auth.csrf-token",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: ".guidebloc.com",
            },
          },
          state: {
            name: "__Secure-next-auth.state",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: ".guidebloc.com",
              maxAge: 900,
            },
          },
          pkceCodeVerifier: {
            name: "__Secure-next-auth.pkce.code_verifier",
            options: {
              httpOnly: true,
              sameSite: "lax" as const,
              path: "/",
              secure: true,
              domain: ".guidebloc.com",
              maxAge: 900,
            },
          },
        },
      }
    : {}),
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60, // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET,
};
