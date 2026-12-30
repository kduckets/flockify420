"use client";

import { create } from "zustand";

interface ScoresStore {
  scores: Record<string, number>;
  commentCounts: Record<string, number>;
  lastCommentAt: Record<string, number>;
  voterCounts: Record<string, number>;
  starCounts: Record<string, number>;
  fetchScores: (albumIds: string[]) => Promise<void>;
  setScore: (albumId: string, score: number | null) => void;
  setVoterCount: (albumId: string, count: number) => void;
  setStarCount: (albumId: string, count: number) => void;
  setCommentCount: (albumId: string, count: number) => void;
  setLastCommentAt: (albumId: string, ts: number) => void;
}

export const useAveragesStore = create<ScoresStore>((set) => ({
  scores: {},
  commentCounts: {},
  lastCommentAt: {},
  voterCounts: {},
  starCounts: {},

  fetchScores: async (albumIds) => {
    try {
      const res = await fetch("/api/scores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: albumIds }),
      });
      const data = await res.json();
      const requested = new Set(albumIds);
      // Replace numbers for the albums we asked about; leave the rest alone.
      const merge = (old: Record<string, number>, fresh?: Record<string, number>) => ({
        ...Object.fromEntries(Object.entries(old).filter(([id]) => !requested.has(id))),
        ...fresh,
      });
      set((state) => ({
        scores: merge(state.scores, data.scores),
        // Merge comment counts so setCommentCount updates aren't wiped by stale fetches
        commentCounts: { ...state.commentCounts, ...(data.commentCounts ?? {}) },
        lastCommentAt: { ...state.lastCommentAt, ...(data.lastCommentAt ?? {}) },
        voterCounts: merge(state.voterCounts, data.voterCounts),
        starCounts: merge(state.starCounts, data.starCounts),
      }));
    } catch { /* silently ignore */ }
  },

  setScore: (albumId, score) =>
    set((state) => {
      const next = { ...state.scores };
      if (score === null) delete next[albumId];
      else next[albumId] = score;
      return { scores: next };
    }),

  setVoterCount: (albumId, count) =>
    set((state) => ({
      voterCounts: { ...state.voterCounts, [albumId]: count },
    })),

  setStarCount: (albumId, count) =>
    set((state) => ({
      starCounts: { ...state.starCounts, [albumId]: count },
    })),

  setCommentCount: (albumId, count) =>
    set((state) => ({
      commentCounts: { ...state.commentCounts, [albumId]: count },
    })),

  setLastCommentAt: (albumId, ts) =>
    set((state) => ({
      lastCommentAt: { ...state.lastCommentAt, [albumId]: ts },
    })),
}));
