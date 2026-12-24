import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createSession, endSession, viewerFromToken } from "./services/auth";

const secure = process.env.NODE_ENV === "production";
// The __Host- prefix makes browsers refuse the cookie unless it is secure and tied to this exact site.
const COOKIE = secure ? "__Host-session" : "session";

export const getViewer = cache(async () => viewerFromToken((await cookies()).get(COOKIE)?.value));

export async function requireViewer(next?: string) {
  const viewer = await getViewer();
  if (!viewer) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return viewer;
}

export async function signIn(userId: string, demo = false) {
  await signOut();
  const { token, expiresAt } = await createSession(userId, demo);
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure, sameSite: "lax", path: "/", expires: expiresAt });
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await endSession(token);
  jar.set(COOKIE, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

/** Vercel sets x-real-ip itself, so visitors can't fake it to dodge rate limits. */
export async function clientIp() {
  return (await headers()).get("x-real-ip") ?? "local";
}
