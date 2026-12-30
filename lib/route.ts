"use client";

import { useSyncExternalStore } from "react";

// Hash routes with the same shape as the original Flockify ("/#/albums/<id>"),
// so the back button works and old links still resolve.
export type Route =
  | { page: "feed" }
  | { page: "album"; id: string }
  | { page: "user"; name: string }
  | { page: "random" | "login" | "scoreboard" | "about" };

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

function decode(s: string) {
  try { return decodeURIComponent(s); } catch { return s; }
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash, () => "");
  const [, page, arg] = hash.split("/");
  if (page === "albums" && arg) return { page: "album", id: decode(arg) };
  if (page === "users" && arg)  return { page: "user", name: decode(arg) };
  if (page === "random" || page === "login" || page === "scoreboard" || page === "about") return { page };
  return { page: "feed" };
}

export const albumHref = (id: string) => `#/albums/${encodeURIComponent(id)}`;
export const userHref  = (name: string) => `#/users/${encodeURIComponent(name)}`;

/** Go to a page without leaving the current one in history. */
export function replaceRoute(hash: string) {
  window.location.replace(hash);
}
