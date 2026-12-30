"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useAlbumStore } from "@/store/albumStore";
import { useAveragesStore } from "@/store/averagesStore";
import { useUIStore } from "@/store/uiStore";
import { albumHref, replaceRoute, useRoute } from "@/lib/route";
import { AlbumPage } from "./AlbumPage";
import { FaotyModal } from "./FaotyModal";
import { Feed } from "./Feed";
import { Login } from "./Login";
import { About, Profile, Scoreboard } from "./Pages";
import { Toolbar } from "./Toolbar";
import type { Album } from "@/types";

export function App({ albums }: { albums: Album[] }) {
  const route = useRoute();
  const { user } = useAuth();
  const [loaded, setLoaded]         = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [showFaoty, setShowFaoty]   = useState(false);
  const [feedKey, setFeedKey]       = useState(0);

  const dynamicAlbums    = useAlbumStore((s) => s.dynamicAlbums);
  const setDynamicAlbums = useAlbumStore((s) => s.setDynamicAlbums);
  const loadVotes        = useAlbumStore((s) => s.loadVotes);
  const loadFavorited    = useAlbumStore((s) => s.loadFavorited);
  const fetchScores      = useAveragesStore((s) => s.fetchScores);
  const allAlbums = useMemo(() => [...dynamicAlbums, ...albums], [dynamicAlbums, albums]);
  const idsRef = useRef<string[]>([]);
  useEffect(() => { idsRef.current = allAlbums.map((a) => a.id); }, [allAlbums]);

  useEffect(() => {
    const staticIds = albums.map((a) => a.id);
    fetch("/api/dynamic-posts")
      .then((r) => r.json())
      .then((data: { albums?: Album[] }) => {
        if (data.albums) setDynamicAlbums(data.albums);
        fetchScores([...(data.albums ?? []).map((a) => a.id), ...staticIds]);
      })
      .catch(() => fetchScores(staticIds))
      .finally(() => setLoaded(true));

    function onVisible() { if (document.visibilityState === "visible") fetchScores(idsRef.current); }
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [albums, fetchScores, setDynamicAlbums]);

  // Load this user's votes and queue once we know who they are.
  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !loaded) return;
    fetch("/api/my-votes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: uid, albumIds: idsRef.current }),
    }).then((r) => r.json()).then((d) => { if (d.votes) loadVotes(d.votes); }).catch(() => {});
    fetch(`/api/collection?userId=${encodeURIComponent(uid)}`)
      .then((r) => r.json()).then((d) => { if (Array.isArray(d.saved)) loadFavorited(d.saved); }).catch(() => {});
  }, [uid, loaded, loadVotes, loadFavorited]);

  // The feed stays mounted behind other pages; put it back where it was.
  const pageKey    = "id" in route ? route.id : "name" in route ? route.name : route.page;
  const onFeed     = route.page === "feed";
  const feedScroll = useRef(0);
  useLayoutEffect(() => {
    window.scrollTo(0, onFeed ? feedScroll.current : 0);
    if (!onFeed) return;
    const save = () => { feedScroll.current = window.scrollY; };
    window.addEventListener("scroll", save, { passive: true });
    return () => window.removeEventListener("scroll", save);
  }, [onFeed, pageKey]);

  // After signing in, go back to whatever they were doing.
  const beforeLogin = useRef("#/");
  useEffect(() => { if (route.page !== "login") beforeLogin.current = window.location.hash || "#/"; }, [route.page, pageKey]);
  const afterLogin = useCallback(() => replaceRoute(beforeLogin.current), []);

  // Roll the dice, then land on the album.
  useEffect(() => {
    if (route.page !== "random" || !loaded) return;
    const pool = idsRef.current;
    const t = setTimeout(() => replaceRoute(albumHref(pool[Math.floor(Math.random() * pool.length)])), 900);
    return () => clearTimeout(t);
  }, [route.page, loaded]);

  // Material ink ripple.
  useEffect(() => {
    function ripple(e: PointerEvent) {
      const el = (e.target as Element).closest<HTMLElement>(".ripple");
      if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const box = el.getBoundingClientRect();
      const ink = document.createElement("span");
      const d = Math.max(box.width, box.height) * 2;
      ink.className = "ink";
      ink.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - box.left - d / 2}px;top:${e.clientY - box.top - d / 2}px`;
      const clip = document.createElement("span");
      clip.className = "ink-clip";
      clip.append(ink);
      el.append(clip);
      setTimeout(() => clip.remove(), 600);
    }
    document.addEventListener("pointerdown", ripple);
    return () => document.removeEventListener("pointerdown", ripple);
  }, []);

  function goHome() {
    // Already on the feed: start it over from the top.
    if (!onFeed) return;
    setSearchOpen(false);
    setFeedKey((k) => k + 1);
    window.scrollTo(0, 0);
  }

  const album = route.page === "album" ? allAlbums.find((a) => a.id === route.id) : undefined;

  return (
    <>
      <Toolbar
        onFeed={onFeed}
        onSearch={() => setSearchOpen((o) => !o)}
        onHome={goHome}
        onFaoty={() => setShowFaoty(true)}
      />
      <main className="content">
        {!loaded && route.page !== "login" && <Spinner />}
        {loaded && (
          <div hidden={!onFeed}>
            <Feed key={feedKey} albums={allAlbums} searchOpen={searchOpen} setSearchOpen={setSearchOpen} onPosted={goHome} />
          </div>
        )}
        {loaded && album && <AlbumPage key={album.id} album={album} allAlbums={allAlbums} />}
        {loaded && route.page === "album" && !album && <p className="empty"><i>That album isn&apos;t here anymore</i></p>}
        {loaded && route.page === "random" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className="dice" src="/images/rollingdice.gif" alt="Rolling the dice" />
        )}
        {loaded && route.page === "user" && <Profile key={route.name} name={route.name} albums={allAlbums} />}
        {loaded && route.page === "scoreboard" && <Scoreboard albums={allAlbums} />}
        {route.page === "about" && <About />}
        {route.page === "login" && <Login onDone={afterLogin} />}
      </main>
      {showFaoty && <FaotyModal albums={albums} onClose={() => setShowFaoty(false)} />}
      <Toast />
    </>
  );
}

export function Spinner() {
  return (
    <div className="spinner" role="status" aria-label="Loading">
      <svg viewBox="0 0 132 132"><circle cx="66" cy="66" r="59" /></svg>
    </div>
  );
}

function Toast() {
  const toast      = useUIStore((s) => s.toast);
  const clearToast = useUIStore((s) => s.clearToast);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(clearToast, 3000);
    return () => clearTimeout(t);
  }, [toast, clearToast]);
  return <div role="status">{toast && <div key={toast.key} className="toast">{toast.text}</div>}</div>;
}
