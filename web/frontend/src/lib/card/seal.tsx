/* eslint-disable @next/next/no-img-element -- Satori dessine une image : <img> est le seul moyen d'y placer QR code et symbole. */
import { STUB } from "./layout";
import { svgUri } from "./svg";

// Sceau Here! compact : QR code de l'invité sur blanc, symbole, « Invitation vérifiée par Here! » et code.
// Commun à « Mon propre modèle » (render.tsx) et aux modèles du catalogue (templates/engine.tsx). Taille de base : 260 × 318.

export const SEAL_SIZE = { width: 260, height: 318 };

const INK = "#0B0B0B";
const RED = "#E10600";

export const HERE_SYMBOL = (mark: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" rx="112" fill="${INK}"/><path fill="${mark}" d="M248.71 70L380.71 70L308.00 318L216.00 318Z"/><circle cx="244.57" cy="400" r="54" fill="${mark}"/></svg>`;

export function CompactSeal({ qr, code, left, top, scale = 1 }: { qr: string; code: string; left: number; top: number; scale?: number }) {
  const s = (n: number) => n * scale;
  return (
    <div
      style={{
        position: "absolute",
        left,
        top,
        width: s(SEAL_SIZE.width),
        height: s(SEAL_SIZE.height),
        borderRadius: s(24),
        background: "#FFFFFF",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        padding: `${s(20)}px ${s(20)}px ${s(14)}px`,
        boxShadow: `0 0 0 ${s(1.5)}px rgba(11,11,11,.08)`,
      }}
    >
      <img src={qr} width={s(204)} height={s(204)} alt="" />
      <div style={{ display: "flex", alignItems: "center", gap: s(8), marginTop: s(12) }}>
        <img src={svgUri(HERE_SYMBOL(RED))} width={s(30)} height={s(30)} alt="" />
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            fontFamily: "Poppins",
            fontSize: s(14),
            fontWeight: 600,
            lineHeight: 1.15,
            color: INK,
          }}
        >
          <span>Invitation vérifiée</span>
          <span>par Here!</span>
        </div>
      </div>
      <div style={{ fontFamily: "DM Mono", fontSize: s(13), letterSpacing: s(0.5), color: "#6B6B6B", marginTop: s(6) }}>{code}</div>
    </div>
  );
}

/**
 * Talon de billet : ce que Satori pose pour chaque invité sur le décor du talon (dessiné dans le fond). La tuile
 * blanche du QR code (quatre modules de marge, le QR SVG n'en a pas) et, sous le nom et la table, le code de
 * l'invitation avec le symbole Here!, discret.
 */
export function StubAccess({ qr, modules, code, color }: { qr: string; modules: number; code: string; color: string }) {
  const { qr: box, codeLine } = STUB;
  // Quatre modules de marge blanche de chaque côté : la tuile fait `modules + 8` modules.
  const pad = Math.ceil((box.size * 4) / (modules + 8));
  return (
    <>
      <div style={{ position: "absolute", left: box.x, top: box.y, width: box.size, height: box.size, background: "#FFFFFF", display: "flex", padding: pad }}>
        <img src={qr} width={box.size - 2 * pad} height={box.size - 2 * pad} alt="" />
      </div>
      <div style={{ position: "absolute", left: codeLine.x, top: codeLine.y, display: "flex", alignItems: "center", gap: 10, opacity: 0.72, color }}>
        <img src={svgUri(HERE_SYMBOL(RED))} width={28} height={28} alt="" />
        <div style={{ display: "flex", fontFamily: "DM Mono", fontSize: 18, letterSpacing: 0.5 }}>{`${code} · vérifiée par Here!`}</div>
      </div>
    </>
  );
}
