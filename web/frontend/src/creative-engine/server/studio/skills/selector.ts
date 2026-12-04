import type { LayoutId } from "../contracts.ts";
import { eventSkill, formatSkill, getSkill, STYLE_IDS, type Skill, type SkillId } from "./registry.ts";

// Sélection des skills (spécification § 7) : la skill de l'événement toujours, puis ce qui sert au rôle de
// l'agent. 4 à 8 skills par appel, sous un budget de caractères : le contexte reste court et ciblé.

/** Budget de texte des skills dans un prompt. */
export const SKILL_BUDGET = 6000;

export interface Selection {
  readonly skills: readonly Skill[];
  readonly text: string;
}

function within(skills: readonly Skill[], short: readonly Skill[] = []): Selection {
  const parts: string[] = [];
  const kept: Skill[] = [];
  let used = 0;
  for (const [skill, isShort] of [...skills.map((s) => [s, false] as const), ...short.map((s) => [s, true] as const)]) {
    const text = formatSkill(skill, isShort);
    if (used + text.length > SKILL_BUDGET) break;
    parts.push(text);
    kept.push(skill);
    used += text.length + 2;
  }
  return { skills: kept, text: parts.join("\n\n") };
}

/** Art Director : l'événement, la qualité, et le catalogue des styles en une ligne chacun (il choisit). */
export function forDirector(type: string): Selection {
  return within(
    [eventSkill(type), getSkill("quality/anti-patterns"), getSkill("color/palette-and-contrast")],
    STYLE_IDS.map((id) => getSkill(id)),
  );
}

/** Design Planner : l'événement, les styles du concept en entier, la composition et la typographie. */
export function forPlanner(type: string, styleIds: readonly string[], layout: LayoutId): Selection {
  const styles = styleIds.filter((id): id is SkillId => (STYLE_IDS as readonly string[]).includes(id)).slice(0, 2).map((id) => getSkill(id));
  const composition: SkillId[] = ["composition/grid-and-negative-space", "composition/qr-integration"];
  if (layout === "editorial" || layout === "asymmetric" || layout === "full-bleed") composition.push("composition/layered-editorial");
  return within([
    eventSkill(type),
    ...styles,
    ...composition.map((id) => getSkill(id)),
    getSkill("typography/hierarchy-and-pairing"),
    getSkill("color/palette-and-contrast"),
  ].slice(0, 8));
}

/** Prompt Architect : l'événement et les styles du concept, rien de typographique (l'image est sans texte). */
export function forPromptArchitect(type: string, styleIds: readonly string[]): Selection {
  const styles = styleIds.filter((id): id is SkillId => (STYLE_IDS as readonly string[]).includes(id)).slice(0, 2).map((id) => getSkill(id));
  return within([eventSkill(type), ...styles, getSkill("quality/anti-patterns")]);
}

/** Art Critic : la grille de revue premium, les anti-patterns, la typographie et l'événement. */
export function forCritic(type: string): Selection {
  return within([
    getSkill("quality/premium-review"),
    getSkill("quality/anti-patterns"),
    getSkill("typography/optical-fit"),
    eventSkill(type),
  ]);
}
