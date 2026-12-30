import type { User } from "firebase/auth";
import { getFlockifyUsername } from "@/data/uidToUsername";
import type { Album } from "@/types";

export function usernameFor(user: User | null): string {
  if (!user) return "";
  return getFlockifyUsername(user.uid) || user.displayName || user.email?.split("@")[0] || "Anonymous";
}

export function postedBy(album: Album, name: string) {
  return !!name && album.creatorName.toLowerCase() === name.toLowerCase();
}

export function isOwnPost(album: Album, user: User | null) {
  if (!user) return false;
  return album.userId ? album.userId === user.uid : postedBy(album, getFlockifyUsername(user.uid) ?? "");
}

/** Genres and tags as one lowercase chip list, like the original. */
export function chipsFor(album: Album): string[] {
  return [...new Set([...album.genre, ...album.tags].map((t) => t.toLowerCase().trim()).filter(Boolean))];
}

/** Tagged for album of the year (FAOTY) or decade (FAOTD). */
export function isFaoty(album: Album) {
  return album.tags.some((t) => /^faot[yd]/i.test(t.replace(/\s/g, "")));
}

export function timeAgo(ts: number): string {
  const sec = Math.abs(Date.now() - ts) / 1000;
  const min = sec / 60, hr = min / 60, day = hr / 24, yr = day / 365;
  const text =
    sec < 45 ? "less than a minute" :
    sec < 90 ? "about a minute" :
    min < 45 ? `${Math.round(min)} minutes` :
    min < 90 ? "about an hour" :
    hr < 24  ? `about ${Math.round(hr)} hours` :
    hr < 42  ? "a day" :
    day < 30 ? `${Math.round(day)} days` :
    day < 45 ? "about a month" :
    day < 365 ? `${Math.round(day / 30)} months` :
    yr < 1.5 ? "about a year" : `${Math.round(yr)} years`;
  return `${text} ago`;
}

export const truncate = (s: string, n: number, end = "..") => (s.length > n ? s.slice(0, n) + end : s);
