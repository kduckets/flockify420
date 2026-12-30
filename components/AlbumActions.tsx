"use client";

import { useState } from "react";
import { Icon } from "./Icons";
import { useAlbumActions, useAlbumStats } from "./useAlbumActions";
import { albumHref } from "@/lib/route";
import { getFlockifyUsername } from "@/data/uidToUsername";
import type { Album } from "@/types";

/** Gold stars earned, plus the empty star you click to award one. */
export function Stars({ album, large }: { album: Album; large?: boolean }) {
  const { stars } = useAlbumStats(album);
  const { vote, castVote } = useAlbumActions(album);
  return (
    <div className={large ? "stars stars-lg" : "stars"}>
      {/* eslint-disable @next/next/no-img-element */}
      {Array.from({ length: stars }, (_, i) => <img key={i} src="/images/gold-star.png" alt="" />)}
      <button
        className="empty-star"
        onClick={() => castVote(2)}
        data-tip={vote === 2 ? "Take back your star" : "Star this album"}
        aria-label={vote === 2 ? "Take back your star" : "Star this album"}
        aria-pressed={vote === 2}
      >
        <img src="/images/empty-star.png" alt="" />
      </button>
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  );
}

/** The round score button. Hover or tap it to see who voted. */
function Score({ album }: { album: Album }) {
  const { score } = useAlbumStats(album);
  const [open, setOpen]     = useState(false);
  const [voters, setVoters] = useState<[string, number][] | null>(null);

  async function show() {
    setOpen(true);
    try {
      const res  = await fetch(`/api/album-ratings?albumId=${encodeURIComponent(album.id)}`);
      const data = await res.json();
      setVoters(Object.entries(data.ratings as Record<string, number>).sort((a, b) => b[1] - a[1]));
    } catch { setVoters([]); }
  }

  return (
    <span className="score" onMouseLeave={() => setOpen(false)}>
      <button
        className="fab ripple"
        onPointerEnter={(e) => { if (e.pointerType === "mouse") show(); }}
        onClick={() => (open ? setOpen(false) : show())}
        onBlur={() => setOpen(false)}
        aria-label={`Score ${score}. Show who voted`}
        aria-expanded={open}
      >
        {score}
      </button>
      {open && (
        <span className="voters" role="status">
          {voters === null ? "Loading…" : voters.length === 0 ? "No votes yet" : voters.map(([id, v]) => (
            <span key={id}>{getFlockifyUsername(id) ?? "someone"} <b>{v === 2 ? "★" : v === 1 ? "↑" : "↓"}</b></span>
          ))}
        </span>
      )}
    </span>
  );
}

/** Save, vote, score and comments. `column` is the desktop card's right edge. */
export function AlbumActions({ album, size, chatSize, column }: {
  album: Album; size: number; chatSize: number; column?: boolean;
}) {
  const { comments } = useAlbumStats(album);
  const { vote, saved, castVote, setSaved } = useAlbumActions(album);

  const button = (name: "save" | "up" | "down", label: string, on: boolean, act: () => void) => (
    <button className={`icon-btn ripple${on ? " on" : ""}`} onClick={act} aria-label={label} aria-pressed={on} data-tip={label}>
      <Icon name={name} size={size} />
    </button>
  );

  const save  = button("save", saved ? "Saved to your queue" : "Save to your queue", saved, () => setSaved(true));
  const up    = button("up", "Upvote this album", vote === 1, () => castVote(1));
  const down  = button("down", "Downvote this album", vote === -1, () => castVote(-1));
  const chat  = (
    <a className="chat-btn" href={albumHref(album.id)} aria-label={`${comments} comments`} data-tip="View comments">
      <Icon name="chat" size={chatSize} />
      {comments > 0 && <span className="badge">{comments}</span>}
    </a>
  );

  return column
    ? <div className="actions actions-col"><Score album={album} />{save}{up}{down}{chat}</div>
    : <div className="actions">{save}{up}<Score album={album} />{down}{chat}</div>;
}
