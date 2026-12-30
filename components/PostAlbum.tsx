"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAlbumStore } from "@/store/albumStore";
import { useUIStore, goToLogin } from "@/store/uiStore";
import { chipsFor, usernameFor } from "@/lib/albums";
import { albumHref } from "@/lib/route";
import { Icon } from "./Icons";
import type { Album } from "@/types";

interface SearchResult {
  id: string;
  album: string;
  artist: string;
  artworkUrl: string;
  releaseDate: string;
  genre: string[];
}

const sameAlbum = (r: SearchResult, a: Album) =>
  a.title.toLowerCase() === r.album.toLowerCase() && a.artist.toLowerCase() === r.artist.toLowerCase();

export function PostAlbum({ albums, onSearchFeed, onPosted }: {
  albums: Album[]; onSearchFeed: () => void; onPosted: () => void;
}) {
  const { user } = useAuth();
  const [query, setQuery]       = useState("");
  const [results, setResults]   = useState<SearchResult[] | null>(null);
  const [busy, setBusy]         = useState(false);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const inputRef  = useRef<HTMLInputElement>(null);
  const latest    = useRef(0);

  async function search(e?: React.FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q) return inputRef.current?.focus();
    const request = ++latest.current;
    setBusy(true);
    let found: SearchResult[] = [];
    try {
      const res = await fetch(`/api/search-albums?q=${encodeURIComponent(q)}`);
      found = (await res.json()).results ?? [];
    } catch { /* shown as no results */ }
    if (request !== latest.current) return;
    setResults(found);
    setBusy(false);
  }

  function clear() {
    latest.current++;
    setQuery("");
    setResults(null);
    setBusy(false);
  }

  return (
    <>
      <div className="post-row">
        <button className="flat ripple mobile" onClick={onSearchFeed} aria-label="Search all posted albums"><Icon name="search" /></button>
        <button className="flat ripple" onClick={() => search()} aria-label="Search for an album to post" data-tip="Search for an album to post"><Icon name="music" size={28} /></button>
        <form onSubmit={search}>
          <input ref={inputRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="post an album" aria-label="Post an album" enterKeyHint="search" />
          {results?.length === 0 && !busy && <div className="no-results">No results found.</div>}
        </form>
        {query && <button className="flat ripple" onClick={clear} aria-label="Clear"><Icon name="clear" /></button>}
      </div>
      {busy && <div className="progress" role="status" aria-label="Searching" />}

      {results && results.length > 0 && (
        <ul className="results">
          {results.map((r) => {
            const posted = albums.find((a) => sameAlbum(r, a));
            return (
              <li key={r.id}>
                <button className="ripple" onClick={() => (user ? setSelected(r) : goToLogin())}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {r.artworkUrl && <img src={r.artworkUrl} alt="" loading="lazy" />}
                  <small>{r.artist} - {r.album}{posted && " **already been posted**"}</small>
                </button>
                {posted && (
                  <p><i>Wanna give props to the original post?</i> <a className="flat ripple" href={albumHref(posted.id)}>Go to posted album</a></p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <PostDialog
          result={selected}
          albums={albums}
          onClose={() => setSelected(null)}
          onPosted={onPosted}
        />
      )}
    </>
  );
}

function PostDialog({ result, albums, onClose, onPosted }: {
  result: SearchResult; albums: Album[]; onClose: () => void; onPosted: () => void;
}) {
  const { user } = useAuth();
  const addDynamicAlbum    = useAlbumStore((s) => s.addDynamicAlbum);
  const removeDynamicAlbum = useAlbumStore((s) => s.removeDynamicAlbum);
  const showToast          = useUIStore((s) => s.showToast);
  const [summary, setSummary] = useState("");
  const [tags, setTags]       = useState<string[]>(result.genre);
  const [labels, setLabels]   = useState<string[]>([]);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    ref.current?.showModal();
    // The page behind shouldn't scroll while the dialog is up.
    document.documentElement.style.overflow = "hidden";
    return () => { document.documentElement.style.overflow = ""; };
  }, []);

  // Fill in genres, styles and the label from Discogs.
  useEffect(() => {
    let live = true;
    fetch(`/api/discogs-enrich?artist=${encodeURIComponent(result.artist)}&album=${encodeURIComponent(result.album)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        setTags((t) => [...new Set([...t, ...(d.genre ?? []), ...(d.styles ?? [])])]);
        setLabels((d.labels ?? []).slice(0, 2));
      })
      .catch(() => {});
    return () => { live = false; };
  }, [result]);

  async function post() {
    if (!user) return goToLogin();
    const createdTs   = new Date().toISOString();
    const creatorName = usernameFor(user);
    const album: Album = {
      id: `dyn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      title: result.album,
      artist: result.artist,
      year: parseInt(result.releaseDate) || 0,
      artworkUrl: result.artworkUrl,
      spotifyUri: "",
      description: summary.trim() || undefined,
      labels,
      genre: [],
      tags,
      creatorName,
      userId: user.uid,
      createdTs,
      postOrder: Date.parse(createdTs),
      legacyScore: 0,
      legacyStars: 0,
    };

    // Show it right away, and take it back if saving fails.
    addDynamicAlbum(album);
    onPosted();
    try {
      const res = await fetch("/api/post-album", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: album.id, album: album.title, artist: album.artist, artworkUrl: album.artworkUrl, spotifyUri: "",
          releaseDate: result.releaseDate, summary: summary.trim(), labels, genre: [], tags, creatorName, userId: user.uid,
        }),
      });
      if (!res.ok) throw new Error();
    } catch {
      removeDynamicAlbum(album.id);
      showToast(`Couldn't post "${album.title}". Try again.`);
      return;
    }
    showToast(`Posted "${album.title}"`);
    fetch("/api/notify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ user: creatorName, album: album.title, artist: album.artist }),
    }).catch(() => {});
  }

  return (
    <dialog ref={ref} className="dialog" onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="dialog-body">
        <h2><b>{result.artist}</b> - {result.album}</h2>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {result.artworkUrl && <img src={result.artworkUrl} alt="" />}
        <label htmlFor="summary" className="hint-red" style={{ visibility: summary.trim() ? "hidden" : undefined }}>
          Please provide a quick description of your post
        </label>
        <textarea id="summary" value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="explain yourself" rows={2} maxLength={500} />
        <label htmlFor="tags" className="hint-blue">Add tags to your post (optional)</label>
        <TagInput tags={tags} onChange={setTags} albums={albums} />
      </div>
      <div className="dialog-actions">
        <button className="raised primary ripple" onClick={post}>post</button>
        <a className="raised listen ripple" href={`https://open.spotify.com/search/${encodeURIComponent(`${result.album} ${result.artist}`)}`} target="_blank" rel="noopener noreferrer">listen</a>
        <button className="raised ripple" onClick={onClose}>close</button>
      </div>
    </dialog>
  );
}

function TagInput({ tags, onChange, albums }: { tags: string[]; onChange: (t: string[]) => void; albums: Album[] }) {
  const [text, setText] = useState("");
  const [known] = useState(() => [...new Set(albums.flatMap(chipsFor))].sort());

  function add(value: string) {
    const v = value.trim();
    if (v && !tags.some((t) => t.toLowerCase() === v.toLowerCase())) onChange([...tags, v]);
    setText("");
  }

  return (
    <div className="tag-input chips">
      {tags.map((t) => (
        <span key={t} className="chip">
          <strong>{t}</strong>
          <button onClick={() => onChange(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}><Icon name="clear" size={20} /></button>
        </span>
      ))}
      <input
        id="tags"
        list="known-tags"
        value={text}
        // Picking a suggestion replaces the whole value at once.
        onChange={(e) => {
          const picked = !(e.nativeEvent as InputEvent).inputType || (e.nativeEvent as InputEvent).inputType === "insertReplacementText";
          if (picked && known.includes(e.target.value)) add(e.target.value);
          else setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(text); }
          if (e.key === "Backspace" && !text) onChange(tags.slice(0, -1));
        }}
        onBlur={() => add(text)}
        placeholder="add hashbrown tags"
      />
      <datalist id="known-tags">{known.map((t) => <option key={t} value={t} />)}</datalist>
    </div>
  );
}
