import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/authCookie";

// Set by the server (not document.cookie) so Safari doesn't cap it at 7 days.
// Not HttpOnly: lib/firebase.ts reads it synchronously before Firebase starts.
// The same refresh token already sits in script-readable IndexedDB, so this
// exposes nothing new to page scripts.
const MAX_AGE = 400 * 24 * 60 * 60; // the longest browsers allow

export async function POST(req: NextRequest) {
  const body = await req.text();
  let parsed: { uid?: unknown; stsTokenManager?: { refreshToken?: unknown } };
  try { parsed = JSON.parse(body); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  if (typeof parsed.uid !== "string" || typeof parsed.stsTokenManager?.refreshToken !== "string" || body.length > 3000) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(AUTH_COOKIE, Buffer.from(body).toString("base64url"), {
    path: "/",
    maxAge: MAX_AGE,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    httpOnly: false,
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(AUTH_COOKIE);
  return res;
}
