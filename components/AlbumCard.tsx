"use client";

import { useState } from "react";
import Image from "next/image";
import { AlbumActions, Stars } from "./AlbumActions";
import { winningYear } from "@/data/faotyWinners";
import { chipsFor, isFaoty, timeAgo, truncate } from "@/lib/albums";
import { albumHref, userHref } from "@/lib/route";
import type { Album } from "@/types";

interface Props {
  album: Album;
  labelCounts: Map<string, number>;
  onTag: (tag: string) => void;
  onLabel: (label: string) => void;
}

export function Cover({ album, sizes }: { album: Album; sizes: string }) {
  const [broken, setBroken] = useState(false);
  if (!album.artworkUrl || broken) return <span className="no-cover">♪</span>;
  return <Image src={album.artworkUrl} alt="" fill sizes={sizes} onError={() => setBroken(true)} />;
}

export function PostedBy({ album, children }: { album: Album; children?: React.ReactNode }) {
  const name = album.creatorName || "unknown";
  return (
    <small className="posted-by">
      <b>posted by <a href={userHref(name)}>{name}</a></b> <i>{timeAgo(album.postOrder)}</i>{children}
    </small>
  );
}

// The original had separate phone and desktop cards; CSS shows one of them.
export function AlbumCard({ album, labelCounts, onTag, onLabel }: Props) {
  const href  = albumHref(album.id);
  const year  = album.year ? ` (${album.year})` : "";
  const won   = winningYear(album.id);
  const cls   = won || isFaoty(album) ? "card highlight" : "card";
  const about = album.description ?? "";
  const tags  = chipsFor(album);
  const winner = won && <div className="winner">{won} FAOTY winner</div>;
  const chips = tags.length > 0 && (
    <div className="chips">
      {tags.map((t) => <button key={t} className="chip" onClick={() => onTag(t)}><small>{t}</small></button>)}
    </div>
  );

  return (
    <article className={cls}>
      <div className="card-mobile mobile">
        <a className="cover" href={album.spotifyUri || href} {...(album.spotifyUri && { target: "_blank", rel: "noopener noreferrer" })} aria-label={`Listen to ${album.title}`}>
          <Cover album={album} sizes="100vw" />
        </a>
        {winner}
        <Stars album={album} />
        <a href={href}>{album.artist} - {album.title}{year}</a>
        {about && <div><a href={href} className="label label-info">{truncate(about, 40)}</a></div>}
        {chips}
        <PostedBy album={album} />
        <AlbumActions album={album} size={28} chatSize={30} />
      </div>

      <div className="card-desktop desktop">
        <a className="cover" href={href} aria-label={`${album.artist}, ${album.title}`}>
          <Cover album={album} sizes="(min-width: 960px) 26vw, 1px" />
        </a>
        <div className="card-body">
          {winner}
          <a href={href} className="headline"><b>{album.artist}</b><br />{truncate(album.title, 32)}{year}</a>
          {album.labels.length > 0 && (
            <div>
              {album.labels.map((l) => (
                <button key={l} className="label label-tag" onClick={() => onLabel(l)} data-tip={`${(labelCounts.get(l) ?? 1) - 1} other posted albums on this label`}>{l}</button>
              ))}
            </div>
          )}
          <Stars album={album} />
          {about && <div className="summary">{truncate(about, 300, "...")}</div>}
          {chips}
          <PostedBy album={album} />
        </div>
        <AlbumActions album={album} size={32} chatSize={34} column />
      </div>
    </article>
  );
}
