"use client";

import { useMemo, useRef, useState } from "react";
import { useAveragesStore } from "@/store/averagesStore";
import { winningYear } from "@/data/faotyWinners";
import { chipsFor, isFaoty } from "@/lib/albums";
import { AlbumCard } from "./AlbumCard";
import { Icon } from "./Icons";
import { PostAlbum } from "./PostAlbum";
import type { Album, SortOrder } from "@/types";

const PAGE = 14;
const DAY  = 86_400_000;
const MONTHS = ["jan", "feb", "march", "april", "may", "june", "july", "aug", "sept", "oct", "nov", "dec"];
const SORTS: SortOrder[] = ["new", "top", "comments", "stars"];

type Range =
  | { kind: "all" | "pastMonth" | "pastYear" | "year" }
  | { kind: "month"; month: number };

type Filter = { type: "tag" | "label"; value: string };

interface Props {
  albums: Album[];
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  /** Start the feed over, so a new post shows up on top. */
  onPosted: () => void;
}

export function Feed({ albums, searchOpen, setSearchOpen, onPosted }: Props) {
  const [now]                   = useState(() => new Date());
  const [sort, setSort]         = useState<SortOrder | "winners">("new");
  const [range, setRange]       = useState<Range>({ kind: "all" });
  const [year, setYear]         = useState(now.getFullYear());
  const [faoty, setFaoty]       = useState(false);
  const [filters, setFilters]   = useState<Filter[]>([]);
  const [search, setSearch]     = useState("");
  const [visible, setVisible]   = useState(PAGE);
  const tabsRef = useRef<HTMLDivElement>(null);

  const scores        = useAveragesStore((s) => s.scores);
  const starCounts    = useAveragesStore((s) => s.starCounts);
  const voterCounts   = useAveragesStore((s) => s.voterCounts);
  const lastCommentAt = useAveragesStore((s) => s.lastCommentAt);

  const years = useMemo(
    () => [...new Set([now.getFullYear(), ...albums.map((a) => new Date(a.postOrder).getFullYear())])].sort((a, b) => b - a),
    [albums, now]
  );

  // How many albums share each label, for the label tooltip.
  const labelCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const a of albums) for (const l of new Set(a.labels)) counts.set(l, (counts.get(l) ?? 0) + 1);
    return counts;
  }, [albums]);

  const shown = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const list = albums.filter((a) => {
      const posted = new Date(a.postOrder);
      if (range.kind === "pastMonth" && a.postOrder < now.getTime() - 30 * DAY) return false;
      if (range.kind === "pastYear" && a.postOrder < now.getTime() - 365 * DAY) return false;
      if ((range.kind === "year" || range.kind === "month") && posted.getFullYear() !== year) return false;
      if (range.kind === "month" && posted.getMonth() !== range.month) return false;
      if (faoty && !isFaoty(a) && !winningYear(a.id)) return false;
      if (!filters.every((f) => (f.type === "label" ? a.labels : chipsFor(a)).includes(f.value))) return false;
      if (words.length) {
        const text = [a.artist, a.title, a.description, a.creatorName, ...a.labels, ...a.genre, ...a.tags].join(" ").toLowerCase();
        if (!words.every((w) => text.includes(w))) return false;
      }
      return true;
    });
    const score = (a: Album) => (voterCounts[a.id] ? scores[a.id] ?? 0 : a.legacyScore);
    const stars = (a: Album) => (voterCounts[a.id] ? starCounts[a.id] ?? 0 : a.legacyStars);
    return list.sort((a, b) => {
      const newest = b.postOrder - a.postOrder;
      // Past winners first, latest year on top, then everyone else by score.
      const won = sort === "winners" ? (winningYear(b.id) ?? 0) - (winningYear(a.id) ?? 0) : 0;
      if (won) return won;
      if (sort === "top" || sort === "winners") return score(b) - score(a) || stars(b) - stars(a) || newest;
      if (sort === "stars")    return stars(b) - stars(a) || score(b) - score(a) || newest;
      if (sort === "comments") return (lastCommentAt[b.id] ?? 0) - (lastCommentAt[a.id] ?? 0) || newest;
      return newest;
    });
  }, [albums, now, range, year, faoty, filters, search, sort, scores, starCounts, voterCounts, lastCommentAt]);

  // Picking a time range ranks it by score, as it always did.
  function pickRange(next: Range) {
    setRange(next);
    setSort("top");
    setFaoty(false);
    setVisible(PAGE);
  }
  function pickFaoty() {
    setFaoty(true);
    setRange({ kind: "all" });
    setSort("winners");
    setVisible(PAGE);
  }
  function addFilter(f: Filter) {
    if (!filters.some((x) => x.type === f.type && x.value === f.value)) setFilters([...filters, f]);
    setVisible(PAGE);
    window.scrollTo(0, 0);
  }

  const isAll = range.kind === "all" && !faoty;
  const tab = (label: string, on: boolean, act: () => void) => (
    <button className={on ? "tab ripple on" : "tab ripple"} aria-pressed={on} onClick={act}>{label}</button>
  );
  const flat = (label: string, on: boolean, act: () => void) => (
    <button key={label} className={on ? "flat ripple on" : "flat ripple"} aria-pressed={on} onClick={act}>{label}</button>
  );

  return (
    <>
      {searchOpen && (
        <div className="search-bar" role="search">
          <button className="flat ripple" onClick={() => setSearchOpen(false)} aria-label="Back"><Icon name="back" /></button>
          <input
            autoFocus
            value={search}
            onChange={(e) => { setSearch(e.target.value); setVisible(PAGE); }}
            onKeyDown={(e) => { if (e.key === "Escape") setSearchOpen(false); }}
            placeholder="search the feed"
            aria-label="Search the feed"
          />
          <button className="flat ripple" onClick={() => { setSearch(""); setSearchOpen(false); }} aria-label="Clear search"><Icon name="clear" /></button>
        </div>
      )}

      <PostAlbum albums={albums} onSearchFeed={() => setSearchOpen(true)} onPosted={onPosted} />

      <div className="range-row desktop">
        <span className="year-select">
          <select
            value={year}
            onChange={(e) => { setYear(+e.target.value); pickRange({ kind: "year" }); }}
            className={range.kind === "year" ? "on" : ""}
            aria-label="Year"
          >
            {years.map((y) => <option key={y}>{y}</option>)}
          </select>
          <i className="caret" />
        </span>
        {flat("faoty", faoty, pickFaoty)}
        {flat("all time", isAll, () => pickRange({ kind: "all" }))}
        {MONTHS.map((m, i) =>
          year === now.getFullYear() && i > now.getMonth()
            ? null
            : flat(m, range.kind === "month" && range.month === i, () => pickRange({ kind: "month", month: i }))
        )}
      </div>

      <div className="tabs mobile">
        <button onClick={() => tabsRef.current?.scrollBy({ left: -160, behavior: "smooth" })} aria-label="Previous tabs"><Icon name="left" /></button>
        <div ref={tabsRef}>
          {tab("past month", range.kind === "pastMonth" && !faoty, () => pickRange({ kind: "pastMonth" }))}
          {tab("past year", range.kind === "pastYear" && !faoty, () => pickRange({ kind: "pastYear" }))}
          {tab("all time", isAll, () => pickRange({ kind: "all" }))}
          {tab("FAOTY", faoty, pickFaoty)}
        </div>
        <button onClick={() => tabsRef.current?.scrollBy({ left: 160, behavior: "smooth" })} aria-label="More tabs"><Icon name="right" /></button>
      </div>

      <div className="sort-row">
        {SORTS.map((s) => (
          <button key={s} className="flat ripple" aria-pressed={sort === s} onClick={() => { setSort(s); setVisible(PAGE); }}>{s}</button>
        ))}
      </div>

      {(filters.length > 0 || search) && (
        <div className="chips filter-chips">
          {search && !searchOpen && (
            <button className="chip" onClick={() => setSearch("")}><strong>“{search}”</strong>&nbsp; x</button>
          )}
          {filters.map((f) => (
            <button key={f.type + f.value} className="chip" onClick={() => setFilters(filters.filter((x) => x !== f))}>
              <strong>{f.value.toLowerCase()}</strong>&nbsp; x
            </button>
          ))}
        </div>
      )}

      {shown.slice(0, visible).map((a) => (
        <AlbumCard
          key={a.id}
          album={a}
          labelCounts={labelCounts}
          onTag={(value) => addFilter({ type: "tag", value })}
          onLabel={(value) => addFilter({ type: "label", value })}
        />
      ))}

      {shown.length > visible && (
        <div className="load-more">
          <button className="flat ripple" onClick={() => setVisible((n) => n + PAGE)}>load more albums</button>
        </div>
      )}
      {shown.length === 0 && <p className="empty"><i>Nothing here yet</i></p>}
    </>
  );
}
