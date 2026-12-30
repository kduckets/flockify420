"use client";

import { useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAlbumStore } from "@/store/albumStore";
import { useAveragesStore } from "@/store/averagesStore";
import { postedBy, truncate, usernameFor } from "@/lib/albums";
import { albumHref, userHref } from "@/lib/route";
import { Cover } from "./AlbumCard";
import { Icon } from "./Icons";
import { useAlbumActions, useAlbumStats } from "./useAlbumActions";
import type { Album } from "@/types";

/* eslint-disable @next/next/no-img-element */

function useScoreOf() {
  const scores = useAveragesStore((s) => s.scores);
  const voters = useAveragesStore((s) => s.voterCounts);
  const stars  = useAveragesStore((s) => s.starCounts);
  return useMemo(() => ({
    score: (a: Album) => (voters[a.id] ? scores[a.id] ?? 0 : a.legacyScore),
    stars: (a: Album) => (voters[a.id] ? stars[a.id] ?? 0 : a.legacyStars),
  }), [scores, voters, stars]);
}

function ProfileAlbum({ album, queued }: { album: Album; queued?: boolean }) {
  const { score, stars, comments } = useAlbumStats(album);
  const { setSaved } = useAlbumActions(album);
  const href = albumHref(album.id);
  return (
    <div className="post-profile">
      <a className="cover" href={href} aria-label={`${album.artist}, ${album.title}`}><Cover album={album} sizes="100px" /></a>
      <a href={href}>{truncate(album.artist, 20, "")}{album.year ? ` (${album.year})` : ""}</a>
      <div className="stars">{Array.from({ length: stars }, (_, i) => <img key={i} src="/images/gold-star.png" alt="" />)}</div>
      <p>
        <b>{score}</b> <small>(<a href={userHref(album.creatorName || "unknown")}>{album.creatorName || "unknown"}</a>)</small>{" "}
        <small><a href={href}>comments ({comments})</a></small>
      </p>
      {queued && <button className="remove-btn" onClick={() => setSaved(false)}>remove from my queue</button>}
    </div>
  );
}

export function Profile({ name, albums }: { name: string; albums: Album[] }) {
  const { user } = useAuth();
  const votes = useAlbumStore((s) => s.votes);
  const queue = useAlbumStore((s) => s.favoritedAlbums);
  const [tab, setTab] = useState<"Posts" | "Likes" | "Queue">("Posts");
  const scoreOf = useScoreOf();
  const mine    = !!user && usernameFor(user).toLowerCase() === name.toLowerCase();

  const posts = useMemo(() => albums.filter((a) => postedBy(a, name) || (mine && a.userId === user?.uid)), [albums, name, mine, user?.uid]);
  const newest = (a: Album, b: Album) => b.postOrder - a.postOrder;
  const list = (
    tab === "Likes" ? albums.filter((a) => (votes[a.id] ?? 0) > 0) :
    tab === "Queue" ? albums.filter((a) => queue.includes(a.id)) : posts
  ).toSorted(newest);

  const total = posts.reduce((n, a) => n + scoreOf.score(a), 0);
  const stars = posts.reduce((n, a) => n + scoreOf.stars(a), 0);

  return (
    <div className="profile">
      <h1>{tab === "Queue" ? "Queue for" : `${tab} by`} {name}</h1>
      <div className="stars">{Array.from({ length: stars }, (_, i) => <img key={i} src="/images/gold-star.png" alt="" />)}</div>
      <small>total score: {total} | ratio: {posts.length ? (total / posts.length).toFixed(1) : 0}</small>
      {/* Only your own votes and queue are loaded, so other people just get Posts. */}
      {mine && (
        <div className="profile-tabs">
          {(["Posts", "Likes", "Queue"] as const).map((t) => (
            <button key={t} className={tab === t ? "tab ripple on" : "tab ripple"} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      )}
      <div className="profile-container">
        {list.map((a) => <ProfileAlbum key={a.id} album={a} queued={tab === "Queue"} />)}
      </div>
      {list.length === 0 && <p className="empty"><i>Nothing here yet</i></p>}
    </div>
  );
}

export function Scoreboard({ albums }: { albums: Album[] }) {
  const scoreOf = useScoreOf();
  const users = useMemo(() => {
    const by = new Map<string, { name: string; score: number; posts: number }>();
    for (const a of albums) {
      if (!a.creatorName) continue;
      const key = a.creatorName.toLowerCase();
      const u = by.get(key) ?? { name: a.creatorName, score: 0, posts: 0 };
      u.score += scoreOf.score(a);
      u.posts += 1;
      by.set(key, u);
    }
    return [...by.values()];
  }, [albums, scoreOf]);

  const table = (title: string, last: string, rows: { name: string; posts?: number; value: string | number }[]) => (
    <>
      <h4>{title}</h4>
      <table>
        <thead><tr><th>rank</th><th>user{last === "ratio" && " (posts)"}</th><th>{last}</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={r.name}>
              <th scope="row">{i + 1}</th>
              <td><a href={userHref(r.name)}>{r.name}{r.posts !== undefined && <b> ({r.posts})</b>}</a></td>
              <td>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );

  return (
    <div className="scoreboard-page">
      {table("All-Time Scores", "score", [...users].sort((a, b) => b.score - a.score).map((u) => ({ name: u.name, value: u.score })))}
      {table("Ratios", "ratio", [...users].sort((a, b) => b.score / b.posts - a.score / a.posts).map((u) => ({ name: u.name, posts: u.posts, value: (u.score / u.posts).toFixed(1) })))}
    </div>
  );
}

export function About() {
  return (
    <div className="about">
      <h2>Welcome to Flockify!</h2>
      <p>Flockify is a place to share and discuss music in a private social setting.</p>
      <p>To get started, post an album to the feed with a short description as to why you think the group will like this album. Your friends can listen, gif-comment, and vote on your musical suggestion. Each upvote and downvote will contribute to your total score.</p>
      <p>Actions on a post:</p>
      <p><Icon name="up" size={28} /> Click the <b>upvote</b> arrow if you like the post. This will add 1 point to the poster&apos;s score.</p>
      <p><Icon name="down" size={28} /> Click the <b>downvote</b> arrow if you dislike the post. This will remove 1 point from the poster&apos;s score.</p>
      <p><Icon name="save" size={28} /> Click the <b>save</b> button to save the album to your queue</p>
      <p><img src="/images/gold-star.png" alt="" height={20} width={20} /> <b>Stars</b> can be awarded to special posts. A listener may deem a posted album worthy of a star for any reason. The poster will receive 2 points for each star.</p>
    </div>
  );
}
