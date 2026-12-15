// Keeps Firebase sign-ins alive when the browser wipes site storage.
//
// Firebase stores the signed-in user in IndexedDB. Safari (and every iOS
// browser) deletes script-written storage after 7 days without a visit, which
// signs people out. So we also keep a minimal copy of the user in a
// server-set cookie (which Safari doesn't purge), and on startup, before
// Firebase initializes, copy it into localStorage. Firebase finds it there,
// migrates it into IndexedDB and refreshes the session as usual.
//
// This relies on Firebase's persisted-user format (UserImpl.toJSON /
// _fromJSON, key "firebase:authUser:<apiKey>:<appName>"). If a Firebase
// upgrade changes that format, the restore silently does nothing.

import type { User } from "firebase/auth";

export const AUTH_COOKIE = "flk_auth";

export function hasAuthCookie(): boolean {
  return document.cookie.split("; ").some((c) => c.startsWith(`${AUTH_COOKIE}=`));
}

function readAuthCookie(): Record<string, unknown> | null {
  const raw = document.cookie
    .split("; ")
    .find((c) => c.startsWith(`${AUTH_COOKIE}=`))
    ?.slice(AUTH_COOKIE.length + 1);
  if (!raw) return null;
  try {
    const b64 = decodeURIComponent(raw).replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(b64));
  } catch {
    return null;
  }
}

/** Call before getAuth(). Seeds localStorage from the cookie if present. */
export function restoreAuthFromCookie(apiKey: string | undefined, appName: string) {
  if (typeof window === "undefined" || !apiKey) return;
  try {
    const saved = readAuthCookie();
    if (!saved) return;
    const key = `firebase:authUser:${apiKey}:${appName}`;
    // If IndexedDB still has the user, Firebase prefers it and removes this copy.
    if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ ...saved, apiKey, appName }));
  } catch { /* storage unavailable: nothing to do */ }
}

/** Save the minimum Firebase needs to restore this user. */
export function saveAuthCookie(user: User) {
  const full = user.toJSON() as Record<string, unknown> & {
    stsTokenManager?: { refreshToken?: string };
  };
  const refreshToken = full.stsTokenManager?.refreshToken;
  if (!refreshToken) return;
  const minimal = {
    uid: full.uid,
    email: full.email,
    emailVerified: full.emailVerified,
    isAnonymous: full.isAnonymous,
    displayName: full.displayName,
    providerData: full.providerData,
    // No access token: Firebase fetches a fresh one with the refresh token.
    stsTokenManager: { refreshToken },
  };
  fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(minimal),
  }).catch(() => {});
}

export async function clearAuthCookie() {
  try {
    await fetch("/api/session", { method: "DELETE" });
  } catch { /* ignore */ }
}
