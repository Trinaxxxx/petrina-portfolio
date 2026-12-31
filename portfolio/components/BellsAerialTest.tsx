"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import type { AerialScene, Failure, Place } from "@/lib/foreshore/bells";

const chip: React.CSSProperties = { background: "rgba(16,20,30,0.78)", padding: "0.4rem 0.7rem", borderRadius: "2px" };
const link: React.CSSProperties = { textDecoration: "underline" };

const PLACES: Place[] = ["Bells stairs", "Winki stairs", "Rocky Point"];
const SLOW_AFTER = 8_000; // ms before saying the connection looks slow
const MESSAGES = {
  loading: "Loading the 3D view…",
  slow: "Still loading. This can take a minute on a slow connection.",
  network: "The 3D view didn't finish loading. Check your connection and try again.",
  unsupported: "This browser can't show the 3D view, so here is a picture of it.",
  stopped: "The 3D view stopped, which can happen when a device runs low on graphics memory.",
};

/** Test page only: the real Bells Beach coastline, before it goes into the main viewer. */
export default function BellsAerialTest() {
  const hostRef = useRef<HTMLDivElement>(null);
  const labelsRef = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState<keyof typeof MESSAGES | null>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const host = hostRef.current!;
    let current = true;
    let scene: AerialScene | undefined;
    const slow = setTimeout(() => setMessage("slow"), SLOW_AFTER);
    const end = () => {
      current = false;
      clearTimeout(slow);
      scene?.dispose();
    };
    const fail = (reason: Failure, error?: unknown) => {
      if (!current) return;
      if (error) console.error(error);
      end();
      host.replaceChildren(); // setup can fail before there is a scene to dispose of
      setMessage(reason);
    };
    (async () => {
      const code = await import("@/lib/foreshore/bells").catch((error: unknown) => fail("network", error));
      if (!code || !current) return;
      try {
        scene = code.createAerialScene(host, {
          onFailure: fail,
          // Written straight to the page, because this runs on every frame of a drag.
          onLabels: (at) => PLACES.forEach((name, i) => {
            const label = labelsRef.current?.children[i] as HTMLElement | undefined;
            if (!label) return;
            label.style.left = `${at[name][0] * 100}%`;
            label.style.top = `${at[name][1] * 100}%`;
          }),
        });
        await scene.ready;
        if (!current) return;
        clearTimeout(slow);
        setMessage(null);
      } catch (error) {
        fail(error instanceof code.AerialError ? error.reason : "stopped", error);
      }
    })();
    return end;
  }, [attempt]);

  const failed = message === "network" || message === "stopped";
  return (
    <section style={{ position: "relative", height: "calc(100svh - 60px)", minHeight: "420px", overflow: "hidden", fontSize: "var(--text-meta)" }}>
      <Image
        src="/projects/bells/cover.jpg"
        alt="Aerial view of Bells Beach: a curved sandy bay between two points, backed by bush, a winding road and two car parks"
        fill
        preload
        sizes="100vw"
        style={{ objectFit: "cover" }}
      />
      <div
        ref={hostRef}
        role="application"
        tabIndex={message ? -1 : 0}
        aria-label="Aerial view of Bells Beach. Use the arrow keys to turn and tilt, and plus or minus to zoom."
        style={{ position: "absolute", inset: 0, cursor: "grab", touchAction: "none", visibility: message ? "hidden" : "visible" }}
      />
      <div ref={labelsRef} aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none", visibility: message ? "hidden" : "visible" }}>
        {PLACES.map((name) => (
          <div key={name} style={{ position: "absolute", width: "9px", height: "9px", margin: "-4.5px", borderRadius: "50%", background: "var(--pk-text)", boxShadow: "0 0 0 2px var(--pk-bg)" }}>
            <span style={{ ...chip, position: "absolute", left: "16px", top: "50%", transform: "translateY(-50%)", whiteSpace: "nowrap" }}>{name}</span>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", top: "1rem", left: "1rem", right: "1rem", display: "grid", justifyItems: "center", gap: "0.5rem", pointerEvents: "none" }}>
        <p role="status" style={message ? chip : undefined}>{message && MESSAGES[message]}</p>
        {failed && (
          <button
            type="button"
            className="tap-target"
            onClick={() => { setMessage("loading"); setAttempt((n) => n + 1); }}
            style={{ background: "var(--pk-copper)", color: "var(--pk-bg)", border: 0, borderRadius: "2px", padding: "0.8rem 1.5rem", cursor: "pointer", pointerEvents: "auto" }}
          >
            Try again
          </button>
        )}
      </div>
      <p style={{ ...chip, position: "absolute", left: 0, bottom: 0, fontSize: "11px", lineHeight: 1.5 }}>
        Terrain adapted from <a href="https://www.ga.gov.au/" style={link}>© Commonwealth of Australia (Geoscience Australia) 2015</a>,{" "}
        <a href="https://creativecommons.org/licenses/by/4.0/" style={link}>CC BY 4.0</a>. Map data{" "}
        <a href="https://www.openstreetmap.org/copyright" style={link}>© OpenStreetMap contributors</a>. Water and surf are illustrative.
      </p>
    </section>
  );
}
