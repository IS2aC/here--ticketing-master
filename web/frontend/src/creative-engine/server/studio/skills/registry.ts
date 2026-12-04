import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cardSkill } from "@/lib/card/skills";
import { STYLE_IDS as STYLES } from "../contracts.ts";

// Registre des skills du studio V2 (spécification § 7) : des fiches courtes, versionnées, lues depuis une liste
// fermée de fichiers du dépôt (skills/content). Jamais un chemin venu d'un utilisateur ou d'un agent. Les règles
// de sécurité ne sont pas dans les skills : elles restent dans le code (policy.ts).

export type SkillCategory = "events" | "art-direction" | "composition" | "typography" | "color" | "quality";

export interface Skill {
  /** « events/mariage », « art-direction/quiet-luxury »… */
  readonly id: string;
  readonly category: SkillCategory;
  readonly version: number;
  readonly rules: string;
  readonly antiPatterns: string;
  readonly decisions: string;
  readonly validation: string;
}

/** Liste fermée : ajouter une skill, c'est ajouter son fichier ET son identifiant ici. */
export const SKILL_IDS = [
  "events/mariage",
  "events/dot",
  "events/anniversaire",
  "events/gala",
  "events/concert",
  "events/hommage",
  ...STYLES,
  "composition/grid-and-negative-space",
  "composition/layered-editorial",
  "composition/portrait-integration",
  "composition/qr-integration",
  "typography/hierarchy-and-pairing",
  "typography/optical-fit",
  "color/palette-and-contrast",
  "quality/premium-review",
  "quality/anti-patterns",
] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export const STYLE_IDS: readonly SkillId[] = STYLES;

const DIR = join(process.cwd(), "src/creative-engine/server/studio/skills/content");

const SECTIONS = { "Règles": "rules", "Anti-patterns": "antiPatterns", "Décisions attendues": "decisions", Validation: "validation" } as const;

/** Fiche Markdown → Skill ; lève une erreur si l'en-tête ne correspond pas au fichier attendu. */
export function parseSkill(id: string, markdown: string): Skill {
  const header = /^---\n([\s\S]*?)\n---/.exec(markdown)?.[1] ?? "";
  const field = (name: string) => new RegExp(`^${name}:\\s*(.+)$`, "m").exec(header)?.[1]?.trim();
  if (field("id") !== id) throw new Error(`Skill ${id} : l'en-tête annonce « ${field("id") ?? "rien"} »`);
  const parts: Record<string, string> = {};
  for (const section of markdown.split(/^## /m).slice(1)) {
    const [heading = "", ...body] = section.split("\n");
    const key = SECTIONS[heading.trim() as keyof typeof SECTIONS];
    if (key) parts[key] = body.join("\n").trim();
  }
  return {
    id,
    category: field("category") as SkillCategory,
    version: Number(field("version") ?? 0),
    rules: parts.rules ?? "",
    antiPatterns: parts.antiPatterns ?? "",
    decisions: parts.decisions ?? "",
    validation: parts.validation ?? "",
  };
}

const cache = new Map<SkillId, Skill>();

export function getSkill(id: SkillId): Skill {
  let skill = cache.get(id);
  if (!skill) {
    if (!(SKILL_IDS as readonly string[]).includes(id)) throw new Error(`Skill inconnue : ${id}`);
    skill = parseSkill(id, readFileSync(join(DIR, `${id}.md`), "utf8"));
    cache.set(id, skill);
  }
  return skill;
}

/** Type d'événement de Here! → skill V2. Les types sans fiche V2 reprennent la fiche V1 du type (lib/card/skills). */
const EVENT_SKILL: Partial<Record<string, SkillId>> = {
  mariage: "events/mariage",
  dot: "events/dot",
  anniversaire: "events/anniversaire",
  funerailles: "events/hommage",
  concert_prive: "events/concert",
};

export function eventSkill(type: string): Skill {
  const id = EVENT_SKILL[type];
  if (id) return getSkill(id);
  // Repli : la direction artistique de la fiche V1 du type (12 types), en règles.
  return {
    id: `events-v1/${type}`,
    category: "events",
    version: 1,
    rules: cardSkill(type, "Illustration") ?? "Événement privé : élégant, chaleureux et soigné.",
    antiPatterns: "Faits inventés (noms, dates, lieux), texte dans l'image.",
    decisions: "Mettre en avant le titre et la date.",
    validation: "",
  };
}

/** Texte d'une skill pour un prompt : règles, anti-patterns et décisions, sans la partie validation. */
export function formatSkill(skill: Skill, short = false): string {
  if (short) return `- ${skill.id} : ${skill.rules.replace(/\s+/g, " ")}`;
  return [`### ${skill.id} (v${skill.version})`, `Règles : ${skill.rules}`, `À éviter : ${skill.antiPatterns}`, `Décisions attendues : ${skill.decisions}`]
    .filter((line) => !line.endsWith(": "))
    .join("\n");
}
