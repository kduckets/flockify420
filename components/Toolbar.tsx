"use client";

import { useEffect, useRef, useState } from "react";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { clearAuthCookie } from "@/lib/authCookie";
import { useAuth } from "@/context/AuthContext";
import { usernameFor } from "@/lib/albums";
import { userHref } from "@/lib/route";
import { Icon, MenuIcon } from "./Icons";

interface Props {
  onFeed: boolean;
  onSearch: () => void;
  onHome: () => void;
  onFaoty: () => void;
}

/* eslint-disable @next/next/no-img-element */
export function Toolbar({ onFeed, onSearch, onHome, onFaoty }: Props) {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen]   = useState(false);
  const [flockOpen, setFlockOpen] = useState(false);
  const menuRef   = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!menuOpen && !flockOpen) return;
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      setFlockOpen(false);
    }
    function onDown(e: PointerEvent) {
      const t = e.target as Element;
      if (!menuRef.current?.contains(t) && !toggleRef.current?.contains(t)) setMenuOpen(false);
      if (!t.closest(".flock")) setFlockOpen(false);
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [menuOpen, flockOpen]);

  async function logout() {
    // Clear the backup first so a reload can't sign the user back in.
    await clearAuthCookie();
    await signOut(auth);
  }

  return (
    <>
      <header className="toolbar">
        <a href="#/" onClick={onHome} className="brand" aria-label="Flockify home">
          <img className="desktop" src="/flockify.png" alt="" />
          <img className="mobile" src="/favicon.png" alt="" />
        </a>

        <div className="flock desktop">
          <img src="/images/birds-wire.png" alt="" />
          <button onClick={() => setFlockOpen((o) => !o)} aria-expanded={flockOpen} data-tip="Change your current flock">
            The Flock <i className="caret" />
          </button>
          {flockOpen && (
            <div className="flock-menu">
              <button onClick={() => setFlockOpen(false)}>The Flock</button>
              <button disabled>Create new flock...</button>
            </div>
          )}
        </div>

        <nav className="toolbar-icons">
          {onFeed && (
            <button className="bar-btn desktop ripple" onClick={onSearch} aria-label="Search all posted albums" data-tip="Search all posted albums">
              <Icon name="search" size={28} />
            </button>
          )}
          <a className="bar-btn ripple" href="#/random" aria-label="Random album" data-tip="Roll the dice for a random album">
            <img src="/dice.png" alt="" />
          </a>
          <a className="bar-btn ripple" href="https://flockify-bins.vercel.app/" target="_blank" rel="noopener noreferrer" aria-label="Go crate diggin" data-tip="Go crate diggin">
            <img src="/images/vinyl.png" alt="" />
          </a>
          <button ref={toggleRef} className="icon-btn ripple" onClick={() => setMenuOpen((o) => !o)} aria-label="Menu" aria-expanded={menuOpen}>
            <Icon name="menu" />
          </button>
        </nav>
      </header>

      {/* Every item closes the menu, whether it navigates or acts. */}
      <aside
        ref={menuRef}
        className={menuOpen ? "sidenav open" : "sidenav"}
        inert={!menuOpen}
        onClick={(e) => { if ((e.target as Element).closest("a, button")) setMenuOpen(false); }}
      >
        <div className="sidenav-head">The Flock</div>
        {!user && <a href="#/login"><MenuIcon name="key" />Sign in</a>}
        <a href="#/"><MenuIcon name="headphones" />Albums</a>
        <a href="#/scoreboard"><MenuIcon name="trophy" />Scoreboard</a>
        <button onClick={onFaoty}><MenuIcon name="star" />FAOTY</button>
        {user && <a href={userHref(usernameFor(user))}><MenuIcon name="user" />My Profile</a>}
        <a href="#/about"><MenuIcon name="info" />About Flockify</a>
        {user && <button onClick={logout}><MenuIcon name="signout" />Logout</button>}
        <button className="close-menu">x Close Menu</button>
      </aside>
    </>
  );
}
