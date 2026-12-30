"use client";

import { useAuth } from "@/context/AuthContext";
import { useAlbumStore, type VoteValue } from "@/store/albumStore";
import { useAveragesStore } from "@/store/averagesStore";
import { useUIStore, goToLogin } from "@/store/uiStore";
import { isOwnPost } from "@/lib/albums";
import type { Album } from "@/types";

/** Live score/star/comment numbers, falling back to the imported legacy ones. */
export function useAlbumStats(album: Album) {
  const voters   = useAveragesStore((s) => s.voterCounts[album.id] ?? 0);
  const score    = useAveragesStore((s) => s.scores[album.id] ?? 0);
  const stars    = useAveragesStore((s) => s.starCounts[album.id] ?? 0);
  const comments = useAveragesStore((s) => s.commentCounts[album.id] ?? 0);
  return {
    score: voters > 0 ? score : album.legacyScore,
    stars: voters > 0 ? stars : album.legacyStars,
    comments,
  };
}

const VOTE_MESSAGE: Record<VoteValue, string> = { 1: "an upvote!", [-1]: "a downvote", 2: "a star!" };

export function useAlbumActions(album: Album) {
  const { user } = useAuth();
  const vote            = (useAlbumStore((s) => s.votes[album.id]) ?? 0) as VoteValue | 0;
  const saved           = useAlbumStore((s) => s.favoritedAlbums.includes(album.id));
  const setVote         = useAlbumStore((s) => s.setVote);
  const toggleFavorited = useAlbumStore((s) => s.toggleFavorited);
  const setScore        = useAveragesStore((s) => s.setScore);
  const setVoterCount   = useAveragesStore((s) => s.setVoterCount);
  const setStarCount    = useAveragesStore((s) => s.setStarCount);
  const showToast       = useUIStore((s) => s.showToast);

  async function castVote(value: VoteValue) {
    if (!user) return goToLogin();
    if (isOwnPost(album, user)) return showToast("You cannot vote on your own post");
    const next: VoteValue | 0 = vote === value ? 0 : value;
    setVote(album.id, next);
    try {
      const res = await fetch("/api/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ albumId: album.id, userId: user.uid, vote: next }),
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setScore(album.id, data.score);
      setVoterCount(album.id, data.voterCount);
      setStarCount(album.id, data.starCount);
      showToast(next === 0 ? `Took back your vote on "${album.title}"` : `Gave "${album.title}" ${VOTE_MESSAGE[next]}`);
    } catch {
      setVote(album.id, vote);
      showToast("That vote didn't go through. Try again.");
    }
  }

  async function setSaved(save: boolean) {
    if (!user) return goToLogin();
    if (save === saved) return showToast(`"${album.title}" is already in your queue`);
    toggleFavorited(album.id);
    try {
      const res = await fetch("/api/collection", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: user.uid, albumId: album.id, save }),
      });
      if (!res.ok) throw new Error();
      showToast(save ? `Saved "${album.title}" to your queue` : `Removed "${album.title}" from your queue`);
    } catch {
      toggleFavorited(album.id);
      showToast("Couldn't update your queue. Try again.");
    }
  }

  return { vote, saved, castVote, setSaved };
}
