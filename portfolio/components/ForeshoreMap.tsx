import { BENCH, LANDINGS, STAIRS, stairFacts } from "@/lib/foreshore/site";
import { MAP, mapShapes } from "@/lib/foreshore/map";
import { ICONS, SIGNS } from "@/lib/foreshore/signs";
import { SEAWARD } from "@/lib/foreshore/studies";

// Illustrated map of the finished site, with a key and the wayfinding signs. It is
// drawn from the design in lib/foreshore, when the page is built, so it matches the 3D scene.

const INK = "#1b2230";
const PAPER = "#fbf6ee";
const ROUTE = "#a8325c";

type Place = {
  name: string;
  about: string;
  icon: string;
  /** Where the badge sits, and the spot it points to if that is somewhere else. */
  at: [x: number, z: number];
  to?: [x: number, z: number];
};
const PLACES: Place[] = [
  { name: "Clifftop footpath", about: "Step-free, 1.8 m wide", at: [-31, 17.1], icon: ICONS.path },
  { name: "Seat", about: "With a back, arms and a sea view", at: [10.5, 7], to: [BENCH.x, BENCH.z], icon: ICONS.seat },
  { name: "Lookout", about: "Level deck at the top of the stairs", at: [-9.5, 4.5], to: [-0.6, 4.5], icon: ICONS.lookout },
  { name: "Beach stairs", about: `${stairFacts().treads} steps in four flights`, at: [-10, -8], to: [STAIRS[4].x, -8], icon: ICONS.stairs },
  { name: "Landings", about: "Three level places to rest", at: [9.5, -10.5], to: [LANDINGS[1].x + 0.4, LANDINGS[1].z], icon: ICONS.landing },
  { name: "New heath", about: "Local coastal plants", at: [-20, 1.5], icon: ICONS.plant },
  { name: "Beach", about: "Sand, with surf beyond", at: [18, -40], icon: ICONS.beach },
  { name: "Cliff edge", about: "Steep drop, keep back", at: [27, -57.5], icon: ICONS.cliff },
];

/** Badges for the signs, kept clear of the places above. */
const SIGN_BADGES: Record<string, [number, number]> = { A: [-9, 20.6], B: [9, 21.4], C: [10.2, 1], D: [18.5, -25.5] };

const R = 2.7; // badge radius in metres

function Glyph({ icon }: { icon: string }) {
  return <path d={icon} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />;
}

/** Joins a badge to what it marks, ending in a dot. */
function Leader({ from, to }: { from: [number, number]; to: [number, number] }) {
  return (
    <>
      <path d={`M${from.join(" ")}L${to.join(" ")}`} stroke={INK} strokeWidth="0.35" />
      <circle cx={to[0]} cy={to[1]} r="0.6" fill={INK} />
    </>
  );
}

const badge: React.CSSProperties = { width: "34px", height: "34px", flexShrink: 0, display: "grid", placeItems: "center", background: PAPER, color: INK };

export default function ForeshoreMap() {
  const shapes = mapShapes();
  const north = -SEAWARD; // degrees round from the top of the map, which is out to sea
  const corner = { x: MAP.x + 7, z: MAP.z + 8 };
  return (
    <>
      <style>{`
        .fm-pair { display: grid; grid-template-columns: 1.45fr 1fr; gap: clamp(1.75rem, 4vw, 3rem); align-items: start; margin-top: 2.25rem; }
        .fm-map { display: block; width: 100%; height: auto; border-radius: 2px; }
        .fm-key { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.7rem; font-size: var(--text-meta); line-height: 1.5; }
        .fm-key li { display: flex; align-items: center; gap: 0.8rem; }
        .fm-signs { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, 1fr); gap: 1.5rem 1.25rem; }
        .fm-sign { min-height: 12rem; }
        @media (max-width: 1000px) { .fm-signs { grid-template-columns: 1fr 1fr; } }
        @media (max-width: 860px) {
          .fm-pair { grid-template-columns: 1fr; }
          .fm-key { grid-template-columns: 1fr 1fr; gap: 0.9rem 1rem; }
        }
        @media (max-width: 480px) { .fm-key, .fm-signs { grid-template-columns: 1fr; } .fm-sign { min-height: 0; } }
      `}</style>

      <div className="fm-pair">
        <figure style={{ margin: 0 }}>
          <svg
            className="fm-map"
            viewBox={`${MAP.x} ${MAP.z} ${MAP.width} ${MAP.depth}`}
            role="img"
            aria-label="Illustrated map with the sea at the top. The clifftop footpath runs along the bottom. From it, the stairs run up the map to the beach, turning right halfway. The key lists each marked place and sign."
          >
            <rect x={MAP.x} y={MAP.z} width={MAP.width} height={MAP.depth} fill="#8fbcc4" />
            <path d={shapes.waves} fill="none" stroke="#c6dfe1" strokeWidth="0.45" />
            <path d={shapes.sand} fill="#ecd9ab" stroke={PAPER} strokeWidth="0.9" />
            <path d={shapes.land} fill="#b7c48c" stroke="#8d9a66" strokeWidth="0.35" />
            <path d={shapes.contours} fill="none" stroke="#a3b178" strokeWidth="0.25" />
            <path d={shapes.cliffs} stroke="#a4532c" strokeWidth="0.45" strokeLinecap="round" />
            <path d={shapes.rocks} fill="#cfc3b0" stroke="#988b79" strokeWidth="0.25" />
            <path d={shapes.bushes} fill="#7d9a63" />
            <path d={shapes.shade} fill="#6a8752" />
            <path d={shapes.path} fill="none" stroke="#8d8577" strokeWidth="2.7" />
            <path d={shapes.path + shapes.link} fill="none" stroke={PAPER} strokeWidth="2" />
            <path d={shapes.paved} fill={PAPER} />
            <path d={shapes.stairs} fill="none" stroke={ROUTE} strokeWidth="2.5" strokeLinejoin="round" />
            <path d={shapes.flights} fill="none" stroke={PAPER} strokeWidth="1.6" strokeDasharray="0.35 0.35" />

            {PLACES.map(({ at, to, name }) => to && <Leader key={name} from={at} to={to} />)}
            {SIGNS.map(({ letter, at }) => <Leader key={letter} from={SIGN_BADGES[letter]} to={[at.x, at.z]} />)}
            {PLACES.map(({ at: [x, z], icon, name }) => (
              <g key={name} color={INK}>
                <circle cx={x} cy={z} r={R} fill={PAPER} stroke={INK} strokeWidth="0.35" />
                <g transform={`translate(${x - R * 0.74} ${z - R * 0.74}) scale(${(R * 1.48) / 24})`}><Glyph icon={icon} /></g>
              </g>
            ))}
            {SIGNS.map(({ letter }) => {
              const [x, z] = SIGN_BADGES[letter];
              return (
                <g key={letter}>
                  <rect x={x - 2.2} y={z - 2.2} width="4.4" height="4.4" rx="0.5" fill={INK} />
                  <text x={x} y={z + 1.15} textAnchor="middle" fontSize="3.3" fontWeight="600" fill={PAPER}>{letter}</text>
                </g>
              );
            })}

            <g transform={`translate(${corner.x} ${corner.z})`} color={INK}>
              <circle r="4.6" fill={PAPER} />
              <g transform={`rotate(${north})`}>
                <path d="M0 -1.3 1.15 3.6 0 2.9 -1.15 3.6Z" fill={INK} />
                <text transform={`translate(0 -2.4) rotate(${-north})`} y="0.95" textAnchor="middle" fontSize="2.7" fontWeight="600" fill={INK}>N</text>
              </g>
            </g>
            <g transform={`translate(${MAP.x + MAP.width - 25} ${MAP.z + MAP.depth - 3.4})`}>
              <rect x="-2" y="-4.6" width="24" height="6.6" rx="0.5" fill={PAPER} />
              <path d="M0 -0.6V0.6H20V-0.6M10 0.6V-0.2" fill="none" stroke={INK} strokeWidth="0.4" />
              <text x="10" y="-1.4" textAnchor="middle" fontSize="2.6" fill={INK}>20 m</text>
            </g>
          </svg>
          <figcaption style={{ marginTop: "0.6rem", fontSize: "var(--text-meta)", lineHeight: 1.6, color: "var(--pk-muted)" }}>
            The sea is at the top, as you see it from the path. Drawn from the same design as the 3D scene.
          </figcaption>
        </figure>

        <ul className="fm-key" aria-label="Key to the map">
          {PLACES.map(({ name, about, icon }) => (
            <li key={name}>
              <span aria-hidden="true" style={{ ...badge, borderRadius: "50%" }}>
                <svg width="24" height="24" viewBox="0 0 24 24"><Glyph icon={icon} /></svg>
              </span>
              <span>
                <span style={{ display: "block", color: "var(--pk-heading)" }}>{name}</span>
                <span style={{ color: "var(--pk-muted)" }}>{about}</span>
              </span>
            </li>
          ))}
        </ul>
      </div>

      <h3 style={{ fontSize: "var(--text-lead)", fontWeight: 500, lineHeight: "var(--leading-snug)", margin: "2.75rem 0 1.25rem" }}>
        Four signs along the way
      </h3>
      <ul className="fm-signs">
        {SIGNS.map(({ letter, name, place, icon, title, lines, arrow }) => (
          <li key={letter}>
            <div style={{ background: INK, border: "1px solid var(--pk-border-accent)", borderRadius: "2px", padding: "1rem 1.1rem", color: PAPER }} className="fm-sign">
              <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-between", margin: "0 -4px 0.6rem" }}>
                <svg width="34" height="34" viewBox="0 0 24 24"><Glyph icon={ICONS[icon]} /></svg>
                {arrow !== undefined && (
                  <svg width="34" height="34" viewBox="0 0 24 24" style={{ transform: `rotate(${arrow}deg)` }}><Glyph icon={ICONS.arrow} /></svg>
                )}
              </div>
              <p style={{ fontSize: "var(--text-h3)", fontWeight: 500, lineHeight: "var(--leading-snug)", marginBottom: "0.5rem" }}>{title}</p>
              {lines.map((text) => <p key={text} style={{ fontSize: "var(--text-meta)", lineHeight: 1.6 }}>{text}</p>)}
            </div>
            <p style={{ marginTop: "0.7rem", fontSize: "var(--text-meta)", lineHeight: 1.5 }}>
              <span style={{ display: "block", color: "var(--pk-heading)" }}>{letter}. {name}</span>
              <span style={{ color: "var(--pk-muted)" }}>{place}</span>
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
