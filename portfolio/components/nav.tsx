"use client";
import { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { useScrollProgress } from "@/lib/motion";

const links = [
  { href: "/", label: "Home" },
  { href: "/technical-breakdowns", label: "Breakdowns" },
  { href: "/ai-tools", label: "AI Tools" },
  { href: "/#contact", label: "Contact" },
  { href: "https://github.com/Trinaxxxx", label: "GitHub ↗", external: true },
];

export default function Nav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const visibleLinks = links.filter((l) => !(l.href === "/" && pathname === "/"));

  const progressRef = useRef<HTMLDivElement>(null);
  useScrollProgress(progressRef);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <nav
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 100,
          background: "rgba(16,20,30,0.45)",
          backdropFilter: "blur(10px)",
          WebkitBackdropFilter: "blur(10px)",
          borderBottom: "0.5px solid var(--pk-border)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 clamp(1.25rem, 4vw, 3rem)",
          height: "60px",
        }}
      >
        <Link
          href="/"
          style={{
            fontFamily: "var(--pk-mono)",
            fontSize: "14px",
            color: "var(--pk-accent)",
            letterSpacing: "0.05em",
            textDecoration: "none",
          }}
        >
          PK
        </Link>

        {/* Desktop links */}
        <ul
          className="hidden md:flex"
          style={{ listStyle: "none", gap: "2.5rem" }}
        >
          {visibleLinks.map((l) => {
            const isActive = l.href === pathname;
            const isExternal = "external" in l;
            const linkStyle: React.CSSProperties = {
              color: isActive ? "var(--pk-text)" : "var(--pk-muted)",
              textDecoration: "none",
              fontSize: "13px",
              letterSpacing: "0.04em",
              transition: "color var(--dur-fast) var(--ease-out-quart)",
            };
            const hoverHandlers = {
              onMouseEnter: (e: React.MouseEvent<HTMLAnchorElement>) =>
                (e.currentTarget.style.color = "var(--pk-text)"),
              onMouseLeave: (e: React.MouseEvent<HTMLAnchorElement>) =>
                (e.currentTarget.style.color = isActive ? "var(--pk-text)" : "var(--pk-muted)"),
            };
            return (
              <li key={l.href}>
                {isExternal ? (
                  <a href={l.href} target="_blank" rel="noopener noreferrer" className="pk-underline" style={linkStyle} {...hoverHandlers}>
                    {l.label}
                  </a>
                ) : (
                  <Link href={l.href} aria-current={isActive ? "page" : undefined} className="pk-underline" data-active={isActive ? "true" : undefined} style={linkStyle} {...hoverHandlers}>
                    {l.label}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>

        {/* Hamburger */}
        <button
          className="flex md:hidden"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            flexDirection: "column",
            gap: "5px",
            padding: "6px",
          }}
        >
          <span style={{ display: "block", width: "22px", height: "1.5px", background: "var(--pk-text)", transition: "transform var(--dur-mid) var(--ease-glide)", transform: open ? "translateY(6.5px) rotate(45deg)" : "none" }} />
          <span style={{ display: "block", width: "22px", height: "1.5px", background: "var(--pk-text)", transition: "opacity var(--dur-fast) var(--ease-out-quart)", opacity: open ? 0 : 1 }} />
          <span style={{ display: "block", width: "22px", height: "1.5px", background: "var(--pk-text)", transition: "transform var(--dur-mid) var(--ease-glide)", transform: open ? "translateY(-6.5px) rotate(-45deg)" : "none" }} />
        </button>
      </nav>

      {/* Vertical scroll progress — home page only, desktop only (hidden on mobile so it
          never overlaps hero body text; breakdowns page uses panel-level scroll) */}
      {pathname === "/" && (
      <div
        className="hidden md:block"
        style={{
          position: "fixed",
          right: "20px",
          top: "50%",
          transform: "translateY(-50%)",
          zIndex: 50,
          pointerEvents: "none",
        }}
      >
        <div
          ref={progressRef}
          style={{
            width: "2px",
            height: "120px",
            background: "rgba(219,220,219,0.14)",
            borderRadius: "2px",
            position: "relative",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              transform: "scaleY(var(--p, 0))",
              transformOrigin: "top",
              background: "var(--pk-accent)",
              borderRadius: "2px",
            }}
          />
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: 0,
              transform: "translate(-50%, calc(-50% + var(--p, 0) * 120px))",
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: "var(--pk-accent)",
              boxShadow: "0 0 8px rgba(219,220,219,0.3)",
            }}
          />
        </div>
      </div>
      )}

      {/* Mobile menu, always mounted so it can glide out as well as in. */}
        <div
          className="nav-menu md:hidden"
          data-open={open}
          inert={!open}
          style={{
            position: "fixed",
            top: "60px",
            left: 0,
            right: 0,
            background: "rgba(16,20,30,0.97)",
            borderBottom: "0.5px solid var(--pk-border)",
            padding: "1.5rem",
            // Scrolls on a phone held sideways, clear of Safari's toolbar.
            maxHeight: "calc(100dvh - 60px)",
            overflowY: "auto",
            zIndex: 99,
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="nav-menu-list">
          {visibleLinks.map((l) => {
            const isExternal = "external" in l;
            const mobileStyle: React.CSSProperties = {
              display: "block",
              color: "var(--pk-muted)",
              textDecoration: "none",
              fontFamily: "var(--pk-mono)",
              fontSize: "13px",
              letterSpacing: "0.06em",
              padding: "0.9rem 0",
              borderBottom: "0.5px solid var(--pk-border)",
            };
            return isExternal ? (
              <a
                key={l.href}
                href={l.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpen(false)}
                style={mobileStyle}
              >
                {l.label}
              </a>
            ) : (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                style={mobileStyle}
              >
                {l.label}
              </Link>
            );
          })}
          </div>
        </div>

      <style>{`
        /* Unrolls from under the bar while the links drop into place. */
        .nav-menu {
          clip-path: inset(0 0 100% 0);
          visibility: hidden;
          transition: clip-path var(--dur-mid) var(--ease-glide), visibility 0s var(--dur-mid);
        }
        .nav-menu-list {
          transform: translateY(-20px);
          opacity: 0;
          transition: transform var(--dur-mid) var(--ease-glide), opacity var(--dur-fast) var(--ease-out-quart);
        }
        .nav-menu[data-open="true"] {
          clip-path: inset(0);
          visibility: visible;
          transition: clip-path var(--dur-glide) var(--ease-glide), visibility 0s;
        }
        .nav-menu[data-open="true"] .nav-menu-list {
          transform: none;
          opacity: 1;
          transition: transform var(--dur-glide) var(--ease-glide), opacity var(--dur-mid) var(--ease-out-quart);
        }
        @media (prefers-reduced-motion: reduce) {
          .nav-menu { transition-delay: 0s !important; }
          .nav-menu-list { transform: none; }
        }
      `}</style>
    </>
  );
}

