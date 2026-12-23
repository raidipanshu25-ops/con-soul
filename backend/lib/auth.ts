import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import { db } from "@/backend/config/firebase";
import bcrypt from "bcryptjs";
import { findUserByEmail, normalizeEmail } from "@/backend/lib/user-lookup";

/** Strip accidental whitespace or wrapping quotes from Vercel/env values. */
function cleanEnv(value?: string): string {
    return (value || "").trim().replace(/^["']|["']$/g, "");
}

export const authOptions: NextAuthOptions = {
    secret: cleanEnv(process.env.NEXTAUTH_SECRET) || undefined,
    providers: [
        GoogleProvider({
            clientId: cleanEnv(process.env.GOOGLE_CLIENT_ID),
            clientSecret: cleanEnv(process.env.GOOGLE_CLIENT_SECRET),
            // Prevent default 3.5s openid-client timeout on serverless cold starts
            httpOptions: {
                timeout: 10000,
            },
        }),
        CredentialsProvider({
            name: "Credentials",
            credentials: {
                email: { label: "Email", type: "email" },
                password: { label: "Password", type: "password" }
            },
            async authorize(credentials) {
                if (!credentials?.email || !credentials?.password) {
                    return null;
                }

                try {
                    const userDoc = await findUserByEmail(credentials.email);
                    if (!userDoc) {
                        return null;
                    }

                    const userData = userDoc.data();
                    if (!userData?.password || typeof userData.password !== "string") {
                        // Account created via Google OAuth without a password
                        return null;
                    }

                    const isValid = await bcrypt.compare(credentials.password, userData.password);

                    if (!isValid) {
                        return null;
                    }

                    return {
                        id: userDoc.id,
                        name: userData.name,
                        email: userData.email,
                        role: userData.role || "customer",
                    } as any;
                } catch (error) {
                    console.error("Auth error:", error);
                    return null;
                }
            }
        }),
    ],
    pages: {
        signIn: '/auth/login',
    },
    theme: {
        colorScheme: "light",
    },
    callbacks: {
        async signIn({ user, account }) {
            if (account?.provider === "google" && user?.email) {
                const email = normalizeEmail(user.email);
                try {
                    const existingDoc = await findUserByEmail(email);

                    if (!existingDoc) {
                        const newUserRef = await db.collection("users").add({
                            name: user.name || "Google User",
                            email,
                            image: user.image || null,
                            provider: "google",
                            role: "customer",
                            createdAt: new Date().toISOString(),
                        });
                        user.id = newUserRef.id;
                        (user as any).role = "customer";
                    } else {
                        user.id = existingDoc.id;
                        (user as any).role = existingDoc.data()?.role || "customer";
                    }
                } catch (error) {
                    console.error("Error saving Google user to Firestore:", error);
                    // Fail closed so sessions without a backing Firestore record are not issued
                    return false;
                }
            }
            // Record login activity
            if (user?.email) {
                try {
                    await db.collection('loginActivity').add({
                        email: normalizeEmail(user.email),
                        name: user.name || 'Unknown',
                        image: user.image || null,
                        provider: account?.provider || 'credentials',
                        loginAt: new Date().toISOString(),
                    });
                } catch (err) {
                    console.error('Failed to record login activity:', err);
                }
            }
            return true;
        },
        async redirect({ url, baseUrl }) {
            // Allows relative callback URLs
            if (url.startsWith("/")) {
                return `${baseUrl}${url}`;
            }
            try {
                const parsedUrl = new URL(url);
                const host = parsedUrl.hostname.toLowerCase();
                const isProdDomain =
                    host === "consoulindia.social" ||
                    host === "www.consoulindia.social" ||
                    host === "con-soul.in" ||
                    host === "www.con-soul.in";
                const isLocalDev =
                    process.env.NODE_ENV !== "production" &&
                    (host === "localhost" || host === "127.0.0.1");
                if (
                    (parsedUrl.protocol === "https:" && isProdDomain) ||
                    isLocalDev
                ) {
                    return url;
                }
            } catch {
                // Ignore parse errors and fall back to baseUrl
            }
            return baseUrl;
        },
        async session({ session, token }) {
            if (session?.user && token?.sub) {
                (session.user as any).id = token.sub;
                (session.user as any).role = (token as any).role || "customer";
            }
            return session;
        },
        async jwt({ token, user, account }) {
            if (user) {
                token.sub = user.id;
                if ((user as any).role) {
                    (token as any).role = (user as any).role;
                }
            }
            if (account?.provider === "google" && user?.email && !(token as any).role) {
                try {
                    const userDoc = await findUserByEmail(user.email);
                    if (userDoc) {
                        token.sub = userDoc.id;
                        (token as any).role = userDoc.data()?.role || "customer";
                    }
                } catch (err) {
                    console.error("Error fetching Google user in JWT callback:", err);
                }
            }
            return token;
        }
    },
    logger: {
        error(code, metadata) {
            console.error(`[next-auth][error][${code}]`, metadata);
        },
        warn(code) {
            console.warn(`[next-auth][warn][${code}]`);
        },
    },
    session: {
        strategy: "jwt",
    },
};
