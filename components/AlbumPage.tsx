"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import { useAlbumStore } from "@/store/albumStore";
import { useAveragesStore } from "@/store/averagesStore";
import { useUIStore, goToLogin } from "@/store/uiStore";
import { chipsFor, isOwnPost, timeAgo, usernameFor } from "@/lib/albums";
import { albumHref, replaceRoute, userHref } from "@/lib/route";
import { AlbumActions, Stars } from "./AlbumActions";
import { Cover, PostedBy } from "./AlbumCard";
import { Icon } from "./Icons";
import type { Album, GifComment } from "@/types";

interface Gif { id: string; title: string; url: string; preview: string }

const json = (method: string, body: unknown): RequestInit => ({
  method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});

function relatedTo(album: Album, all: Album[]) {
  const genres = new Set(chipsFor(album));
  return all
    .filter((a) => a.id !== album.id && a.artworkUrl)
    .map((a) => ({
      a,
      relevance:
        (a.artist === album.artist ? 10 : 0) +
        (a.labels.some((l) => album.labels.includes(l)) ? 4 : 0) +
        chipsFor(a).filter((c) => genres.has(c)).length * 3,
    }))
    .filter((x) => x.relevance > 0)
    .sort((x, y) => y.relevance - x.relevance || y.a.legacyScore - x.a.legacyScore)
    .slice(0, 10)
    .map((x) => x.a);
}

export function AlbumPage({ album, allAlbums }: { album: Album; allAlbums: Album[] }) {
  const { user } = useAuth();
  const removeDynamicAlbum = useAlbumStore((s) => s.removeDynamicAlbum);
  const showToast = useUIStore((s) => s.showToast);
  const related   = useMemo(() => relatedTo(album, allAlbums), [album, allAlbums]);

  const query      = encodeURIComponent(`${album.title} ${album.artist}`);
  const spotifyId  = album.spotifyUri.match(/open\.spotify\.com\/album\/(\w+)/)?.[1];
  const spotifyUrl = album.spotifyUri || `https://open.spotify.com/search/${query}`;
  const title      = `${album.artist} - ${album.title}${album.year ? ` (${album.year})` : ""}`;
  const tags       = chipsFor(album);

  async function deletePost() {
    if (!user || !confirm("Remove this post?")) return;
    const res = await fetch("/api/delete-post", json("DELETE", { id: album.id, userId: user.uid })).catch(() => null);
    if (!res?.ok) return showToast("Couldn't delete that post. Try again.");
    replaceRoute("#/");
    removeDynamicAlbum(album.id);
  }

  return (
    <div className="album-page">
      <div className="album-media">
        <a className="cover" href={spotifyUrl} target="_blank" rel="noopener noreferrer" aria-label={`Listen to ${album.title}`}>
          <Cover album={album} sizes="(min-width: 960px) 50vw, 90vw" />
        </a>
        {spotifyId && (
          <iframe className="desktop" src={`https://open.spotify.com/embed/album/${spotifyId}?theme=0`} height={80} loading="lazy" title="Spotify player" allow="encrypted-media; clipboard-write" />
        )}
        {album.spotifyUri ? (
          <iframe src={`https://embed.song.link/?url=${encodeURIComponent(album.spotifyUri)}&theme=dark`} height={88} loading="lazy" title="Listen on other services" />
        ) : (
          <p className="listen-links">
            listen on <a href={spotifyUrl} target="_blank" rel="noopener noreferrer">Spotify</a> or{" "}
            <a href={`https://music.apple.com/search?term=${query}`} target="_blank" rel="noopener noreferrer">Apple Music</a>
          </p>
        )}
      </div>

      <div className="album-info">
        <div className="album-stars"><Stars album={album} large /></div>
        <div className="album-actions"><AlbumActions album={album} size={32} chatSize={34} /></div>
        <div className="album-title">
          <a href={spotifyUrl} target="_blank" rel="noopener noreferrer">{title}</a>
          <PostedBy album={album}>
            {album.id.startsWith("dyn_") && isOwnPost(album, user) && <button className="link" onClick={deletePost}>&nbsp;&mdash; delete</button>}
          </PostedBy>
        </div>
        {album.description && <p className="album-summary">{album.description}</p>}
        {tags.length > 0 && <div className="chips">{tags.map((t) => <span key={t} className="chip"><small>{t}</small></span>)}</div>}

        <Comments album={album} />

        {related.length > 0 && (
          <>
            <p className="related-title"><i><b>Related Albums:</b></i></p>
            <ul className="related">
              {related.map((a) => (
                <li key={a.id}>
                  <a href={albumHref(a.id)} data-tip={`${a.artist} - ${a.title}`} aria-label={`${a.artist} - ${a.title}`}>
                    <Image src={a.artworkUrl} alt="" width={100} height={100} />
                  </a>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}

function Comments({ album }: { album: Album }) {
  const { user } = useAuth();
  const showToast        = useUIStore((s) => s.showToast);
  const setCommentCount  = useAveragesStore((s) => s.setCommentCount);
  const setLastCommentAt = useAveragesStore((s) => s.setLastCommentAt);
  const [comments, setComments]   = useState<GifComment[]>([]);
  const [searchText, setSearch]   = useState("");
  const [link, setLink]           = useState("");
  const [gifs, setGifs]           = useState<Gif[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [posting, setPosting]     = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/comments?albumId=${encodeURIComponent(album.id)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!live || !d.comments) return;
        setComments(d.comments);
        setCommentCount(album.id, d.comments.length);
      })
      .catch(() => {});
    return () => { live = false; };
  }, [album.id, setCommentCount]);

  async function findGifs(e: React.FormEvent) {
    e.preventDefault();
    if (!searchText.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/gifs?q=${encodeURIComponent(searchText.trim())}`);
      setGifs((await res.json()).gifs ?? []);
    } catch { setGifs([]); }
    setSearching(false);
  }

  async function addComment(gifUrl: string) {
    if (!user) return goToLogin();
    if (!/^https:\/\/\S+$/.test(gifUrl)) return showToast("Paste a link that starts with https://");
    setPosting(true);
    try {
      const res = await fetch("/api/comments", json("POST", { albumId: album.id, gifUrl, author: usernameFor(user), visitorId: user.uid }));
      if (!res.ok) throw new Error();
      const { comment } = await res.json();
      setComments((c) => [...c, comment]);
      setCommentCount(album.id, comments.length + 1);
      setLastCommentAt(album.id, comment.timestamp);
      setGifs(null); setSearch(""); setLink("");
    } catch { showToast("Couldn't add that gif. Try again."); }
    setPosting(false);
  }

  async function deleteComment(c: GifComment) {
    const res = await fetch("/api/comments", json("DELETE", { albumId: album.id, commentId: c.id, visitorId: user?.uid })).catch(() => null);
    if (!res?.ok) return showToast("Couldn't delete that comment. Try again.");
    setComments((all) => all.filter((x) => x.id !== c.id));
    setCommentCount(album.id, comments.length - 1);
  }

  async function likeComment(c: GifComment) {
    if (!user) return goToLogin();
    const res = await fetch("/api/comments", json("PATCH", { albumId: album.id, commentId: c.id, visitorId: user.uid })).catch(() => null);
    if (!res?.ok) return showToast("Couldn't like that comment. Try again.");
    const { likes } = await res.json();
    setComments((all) => all.map((x) => (x.id === c.id ? { ...x, likes } : x)));
  }

  return (
    <>
      {comments.map((c) => {
        const liked = !!user && !!c.likes?.[user.uid];
        return (
          <div key={c.id} className="cmt">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.gifUrl} alt={`Gif from ${c.author || "someone"}`} className="gif" />
            <div className="cmt-likes">
              <button className={liked ? "on" : ""} onClick={() => likeComment(c)} aria-label="Like this comment" aria-pressed={liked}><Icon name="thumb" size={22} /></button>
              <b>{Object.keys(c.likes ?? {}).length}</b>
            </div>
            <p className="author">
              posted by {c.author ? <a href={userHref(c.author)}>{c.author}</a> : "someone"} {timeAgo(c.timestamp)}
              {user && c.visitorId === user.uid && <> <button className="link" onClick={() => deleteComment(c)}>(delete)</button></>}
            </p>
          </div>
        );
      })}

      <div className="cmt-form">
        {!user ? <p><a href="#/login">Sign in</a> to post a comment</p> : (
          <>
            <small className="desktop">Add a gif comment:</small>
            <div className="gif-forms">
              <form onSubmit={findGifs}>
                <input value={searchText} onChange={(e) => setSearch(e.target.value)} placeholder=" " id="gif-search" enterKeyHint="search" />
                <label htmlFor="gif-search">Search for a gif</label>
                <button className="mobile">search for gif</button>
              </form>
              <span className="mobile">or</span>
              <form onSubmit={(e) => { e.preventDefault(); if (link.trim()) addComment(link.trim()); }}>
                <input value={link} onChange={(e) => setLink(e.target.value)} placeholder=" " id="gif-link" inputMode="url" />
                <label htmlFor="gif-link">Paste gif link</label>
                <button className="mobile">paste gif link</button>
              </form>
            </div>
          </>
        )}
      </div>

      {searching && <p>Searching…</p>}
      {!searching && gifs?.length === 0 && <p><i>No gifs found</i></p>}
      {!searching && gifs && gifs.length > 0 && (
        <div className="gifs">
          {gifs.map((g) => (
            <button key={g.id} disabled={posting} onClick={() => addComment(g.url)} aria-label={g.title || "Add this gif"}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={g.preview} alt="" height={100} />
            </button>
          ))}
        </div>
      )}
    </>
  );
}
