"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "@/components/icons";

// Le parcours en une seule vue : la courbe des réponses d'un mariage de 324 invités, de l'import de la liste
// au jour J. Chaque étape est un repère sur la courbe ; au survol (ou au toucher), son détail s'affiche.

const DAYS = 35; // la liste est importée 35 jours avant
const GUESTS = 324;

// Réponses cumulées (jour, réponses) : elles montent après l'envoi, puis après chaque relance.
const CURVE: [number, number][] = [
  [-35, 0],
  [-30, 0],
  [-29, 95],
  [-28, 140],
  [-26, 165],
  [-22, 176],
  [-14, 180],
  [-13, 220],
  [-11, 240],
  [-8, 250],
  [-7, 250],
  [-6, 280],
  [-4, 295],
  [-1, 301],
  [0, 302],
];

type Step = {
  day: number;
  label: string;
  tick: string;
  icon: IconName;
  title: string;
  text: string;
  stat: string;
};

const STEPS: Step[] = [
  {
    day: -35,
    label: "Votre liste",
    tick: "J-35",
    icon: "importer",
    title: "Vous importez votre liste",
    text: "Vous créez l'événement et importez votre fichier Excel. Here! signale les numéros à vérifier.",
    stat: "324 invités",
  },
  {
    day: -30,
    label: "Envoi",
    tick: "J-30",
    icon: "invitation",
    title: "Chaque invité reçoit sa carte",
    text: "Here! envoie à chacun sa carte sur WhatsApp, à votre nom, avec son QR code personnel.",
    stat: "180 réponses en quelques jours",
  },
  {
    day: -14,
    label: "Relance 1",
    tick: "J-14",
    icon: "relance",
    title: "Here! relance sans réponse",
    text: "Seuls les invités qui n'ont pas répondu reçoivent un rappel. Les autres ne sont pas dérangés.",
    stat: "+70 réponses",
  },
  {
    day: -7,
    label: "Relance 2",
    tick: "J-7",
    icon: "horloge",
    title: "Un dernier rappel",
    text: "Avant la date limite de réponse, un rappel part aux derniers invités sans réponse.",
    stat: "+52 réponses",
  },
  {
    day: 0,
    label: "Jour J",
    tick: "Jour J",
    icon: "scanner",
    title: "Vos invités entrent en un scan",
    text: "À l'entrée, vos agents scannent le QR code avec un téléphone : ils voient tout de suite qui est attendu.",
    stat: "302 réponses sur 324",
  },
];

// Zone du graphe dans le viewBox : large sur ordinateur, plus haut et plus serré sur téléphone.
type Frame = {
  W: number;
  H: number;
  L: number;
  R: number;
  T: number;
  B: number;
};
const WIDE: Frame = { W: 1000, H: 360, L: 56, R: 970, T: 44, B: 310 };
const NARROW: Frame = { W: 520, H: 400, L: 40, R: 500, T: 44, B: 350 };

const answersAt = (day: number) => {
  // réponses au jour donné (interpolation linéaire)
  for (let i = 1; i < CURVE.length; i++) {
    const [d0, n0] = CURVE[i - 1];
    const [d1, n1] = CURVE[i];
    if (day <= d1) return n0 + ((day - d0) / (d1 - d0 || 1)) * (n1 - n0);
  }
  return CURVE.at(-1)![1];
};

function geometry(f: Frame) {
  const x = (day: number) => f.L + ((day + DAYS) / DAYS) * (f.R - f.L);
  const y = (n: number) => f.B - (n / GUESTS) * (f.B - f.T);
  // Courbe adoucie qui passe par les milieux des segments (pas de dépassement).
  const p = CURVE.map(([d, n]) => [x(d), y(n)] as const);
  let line = `M${p[0][0].toFixed(1)},${p[0][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 1; i++) {
    const mx = (p[i][0] + p[i + 1][0]) / 2;
    const my = (p[i][1] + p[i + 1][1]) / 2;
    line += ` Q${p[i][0].toFixed(1)},${p[i][1].toFixed(1)} ${mx.toFixed(1)},${my.toFixed(1)}`;
  }
  const last = p.at(-1)!;
  line += ` L${last[0].toFixed(1)},${last[1].toFixed(1)}`;
  const area = `${line} L${x(0)},${f.B} L${x(-DAYS)},${f.B} Z`;
  return { x, y, line, area };
}

export function PathChart() {
  const [active, setActive] = useState<number | null>(null);
  const [shown, setShown] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const sync = () => setNarrow(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // La courbe se dessine quand le graphe arrive à l'écran.
  useEffect(() => {
    const el = root.current;
    if (!el) return undefined;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const f = narrow ? NARROW : WIDE;
  const { W, H, L, R, T, B } = f;
  const { x, y, line, area } = geometry(f);
  const step = active === null ? null : STEPS[active];
  const px = step ? (x(step.day) / W) * 100 : 0;
  const py = step ? (y(answersAt(step.day)) / H) * 100 : 0;

  return (
    <div className={`lp-path${shown ? " in" : ""}`} ref={root} onMouseLeave={() => setActive(null)}>
      <div className="lp-path-plot">
        <div className="lp-path-canvas">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label="Réponses reçues pour un mariage de 324 invités : 180 après l'envoi, 250 après la relance 1, 302 le jour J."
          >
            <defs>
              <linearGradient id="lp-area" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#E10600" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#E10600" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[0, 100, 200, 300].map((n) => (
              <g key={n} className="lp-path-grid">
                <line x1={L} x2={R} y1={y(n)} y2={y(n)} />
                {n ? (
                  <text x={L - 12} y={y(n) + 4} textAnchor="end">
                    {n}
                  </text>
                ) : null}
              </g>
            ))}
            {STEPS.map((s, i) => (
              <g key={s.label} className={`lp-path-mark${active === i ? " on" : ""}`}>
                <line x1={x(s.day)} x2={x(s.day)} y1={T - 18} y2={B} />
                <text x={x(s.day)} y={T - 26} textAnchor={i === 0 ? "start" : i === STEPS.length - 1 ? "end" : "middle"}>
                  {s.label}
                </text>
                <text className="tick" x={x(s.day)} y={B + 26} textAnchor={i === 0 ? "start" : i === STEPS.length - 1 ? "end" : "middle"}>
                  {s.tick}
                </text>
              </g>
            ))}
            <path className="lp-path-area" d={area} fill="url(#lp-area)" />
            <path className="lp-path-line" d={line} pathLength={1} />
          </svg>

          {/* Points des étapes : boutons, pour le survol, le toucher et le clavier. */}
          {STEPS.map((s, i) => (
            <button
              key={s.label}
              type="button"
              className={`lp-path-dot${active === i ? " on" : ""}`}
              style={{
                left: `${(x(s.day) / W) * 100}%`,
                top: `${(y(answersAt(s.day)) / H) * 100}%`,
                transitionDelay: `${0.25 + i * 0.18}s`,
              }}
              aria-label={`${s.label} : ${s.title}`}
              aria-expanded={active === i}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onClick={() => setActive(i)}
            >
              <Icon name={s.icon} width={16} height={16} />
            </button>
          ))}
        </div>

        {step ? (
          <div className={`lp-path-tip${px > 62 ? " left" : ""}`} style={{ left: `${px}%`, top: `${py}%` }} role="status">
            <p className="lp-path-tip-head">
              <span>
                <Icon name={step.icon} width={16} height={16} />
              </span>
              {step.tick === step.label ? step.label : `${step.tick} · ${step.label}`}
            </p>
            <p className="lp-path-tip-title">{step.title}</p>
            <p className="lp-path-tip-text">{step.text}</p>
            <p className="lp-path-tip-stat">{step.stat}</p>
          </div>
        ) : null}
      </div>
      <p className="lp-path-hint">{step ? " " : "Survolez ou touchez une étape pour la voir en détail."}</p>
    </div>
  );
}
