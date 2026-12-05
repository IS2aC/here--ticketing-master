import Image from "next/image";
import { Icon, type IconName } from "@/components/icons";

// Accueil : Here! au centre, relié à tout ce qu'il prend en charge (repris du schéma « Une seule plateforme »).
// La forme suit la place libre de la carte d'accueil : les tuiles sont posées sur une ellipse, en pourcentages.
const HUB: { icon: IconName; label: string }[] = [
  { icon: "message", label: "WhatsApp" },
  { icon: "relance", label: "Relances" },
  { icon: "statistiques", label: "Réponses" },
  { icon: "qr-code", label: "QR code" },
  { icon: "scanner", label: "Accueil" },
  { icon: "telephone", label: "Appels" },
  { icon: "importer", label: "Liste Excel" },
  { icon: "invitation", label: "Cartes" },
];

const RX = 41; // rayon horizontal de l'ellipse, en % de la largeur
const RY = 38; // rayon vertical, en % de la hauteur

function point(i: number) {
  const a = -Math.PI / 2 + (i * 2 * Math.PI) / HUB.length;
  return { x: 50 + RX * Math.cos(a), y: 50 + RY * Math.sin(a) };
}

export function HeroHub() {
  return (
    <div className="lp-hub" role="img" aria-label={`Here! s'occupe de tout : ${HUB.map((h) => h.label).join(", ")}.`}>
      <svg className="lp-hub-lines" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <ellipse cx="50" cy="50" rx={RX} ry={RY} className="lp-hub-ring" vectorEffect="non-scaling-stroke" />
        {HUB.map((h, i) => {
          const p = point(i);
          return (
            <line
              key={h.label}
              x1={p.x.toFixed(2)}
              y1={p.y.toFixed(2)}
              x2="50"
              y2="50"
              className="lp-hub-ray"
              style={{ animationDelay: `${(-i * 0.35).toFixed(2)}s` }}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>
      <div className="lp-hub-center" aria-hidden="true">
        <Image src="/brand/symbole.svg" alt="" width={44} height={44} />
      </div>
      {HUB.map((h, i) => {
        const p = point(i);
        return (
          <span
            key={h.label}
            className="lp-hub-tile"
            aria-hidden="true"
            style={{ left: `${p.x.toFixed(2)}%`, top: `${p.y.toFixed(2)}%`, animationDelay: `${(0.5 + i * 0.07).toFixed(2)}s` }}
          >
            <Icon name={h.icon} width={22} height={22} />
            <small>{h.label}</small>
          </span>
        );
      })}
    </div>
  );
}
