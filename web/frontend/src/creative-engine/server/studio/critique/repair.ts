import { LAYOUTS, TREATMENTS, type Critique, type DesignSpec, type RepairOp } from "../contracts.ts";
import { calmZone } from "../composition/assetPlacement.ts";
import { planLayout } from "../composition/layouts.ts";
import { validateSpec } from "../validateSpec.ts";

// Réparations (spécification § 10) : le critique propose, le code décide. Seuls les défauts observables, majeurs
// ou critiques, sont corrigés ; chaque opération est appliquée à la spec puis revalidée, et celle qui la rend
// invalide est écartée. Jamais de code, jamais de coordonnées.

/** Au plus 3 opérations par tour : au-delà, on ne sait plus laquelle a aidé. */
export const MAX_OPS = 3;

const SEVERITY = { critical: 0, major: 1, minor: 2 } as const;

export function selectRepair(critique: Critique): RepairOp[] {
  const seen = new Set<string>();
  const ops: RepairOp[] = [];
  const issues = critique.issues
    .filter((i) => i.observable && i.severity !== "minor" && i.repair)
    .sort((a, b) => SEVERITY[a.severity] - SEVERITY[b.severity]);
  for (const issue of issues) {
    const op = issue.repair!;
    // Une cible ne change qu'une fois par tour : deux corrections contradictoires s'annuleraient.
    const key = op.op === "set-font" || op.op === "set-color" || op.op === "clear-copy" ? `${op.op}:${op.target}` : op.op;
    if (seen.has(key)) continue;
    seen.add(key);
    ops.push(op);
    if (ops.length === MAX_OPS) break;
  }
  return ops;
}

export interface RepairResult {
  readonly spec: DesignSpec;
  readonly applied: readonly RepairOp[];
  readonly rejected: readonly { readonly op: RepairOp; readonly reason: string }[];
  /** Nouvelle image : ce qu'elle doit corriger (demande du critique, ou zone calme déplacée). Null : on garde l'image. */
  readonly regenerate: string | null;
}

type Patch = { spec: DesignSpec } | { error: string };

function patch(spec: DesignSpec, op: RepairOp): Patch {
  const value = op.value ?? "";
  switch (op.op) {
    case "set-font": {
      if (op.target !== "title" && op.target !== "text" && op.target !== "accent" && op.target !== "guest") return { error: "cible de police inconnue" };
      return { spec: { ...spec, fonts: { ...spec.fonts, [op.target]: value } } };
    }
    case "set-color": {
      if (op.target !== "background" && op.target !== "ink" && op.target !== "muted" && op.target !== "accent") return { error: "cible de couleur inconnue" };
      return { spec: { ...spec, palette: { ...spec.palette, [op.target]: value.toUpperCase() } } };
    }
    case "set-title-scale": {
      const scale = Number(value);
      if (!Number.isFinite(scale)) return { error: "échelle illisible" };
      return { spec: { ...spec, params: { ...spec.params, titleScale: Math.round(scale * 100) / 100 } } };
    }
    case "set-density":
      return { spec: { ...spec, params: { ...spec.params, density: value as DesignSpec["params"]["density"] } } };
    case "set-treatment":
      if (!(TREATMENTS as readonly string[]).includes(value)) return { error: "traitement inconnu" };
      return { spec: { ...spec, treatment: value as DesignSpec["treatment"] } };
    case "set-layout": {
      if (!(LAYOUTS as readonly string[]).includes(value)) return { error: "mise en page inconnue" };
      const layout = value as DesignSpec["layout"];
      // Passer en typographique retire l'image ; l'inverse demanderait une image que la spec ne décrit pas.
      return { spec: { ...spec, layout, assets: layout === "type-first" ? [] : spec.assets } };
    }
    case "set-image-side":
      return { spec: { ...spec, params: { ...spec.params, imageSide: value as DesignSpec["params"]["imageSide"] } } };
    case "clear-copy":
      if (op.target !== "eyebrow" && op.target !== "closing") return { error: "seuls le surtitre et la phrase de fin peuvent disparaître" };
      return { spec: { ...spec, copy: { ...spec.copy, [op.target]: "" } } };
    case "regenerate-image":
      return { spec };
  }
}

export function applyRepair(spec: DesignSpec, ops: readonly RepairOp[], hasImage: boolean): RepairResult {
  let current = spec;
  const applied: RepairOp[] = [];
  const rejected: { op: RepairOp; reason: string }[] = [];
  let regenerate: string | null = null;
  for (const op of ops) {
    if (op.op === "regenerate-image") {
      if (!hasImage || current.assets.length === 0) rejected.push({ op, reason: "la carte n'a pas d'image" });
      else {
        regenerate = op.value?.trim() || "Respecter davantage la zone calme et le concept.";
        applied.push(op);
      }
      continue;
    }
    const next = patch(current, op);
    if ("error" in next) {
      rejected.push({ op, reason: next.error });
      continue;
    }
    const checked = validateSpec(next.spec, { hasImage: hasImage && next.spec.assets.length > 0 });
    if (!checked.ok) {
      rejected.push({ op, reason: checked.problems.join(" ; ") });
      continue;
    }
    current = checked.spec;
    applied.push(op);
  }
  // Nouvelle image seulement si du texte est posé dessus et que la mise en page ou le cadre de l'image change :
  // l'ancienne zone calme ne correspond plus. Un changement d'espacement ou un simple recadrage (editorial,
  // split) garde l'image.
  if (current.assets.length > 0 && regenerate === null) {
    const before = planLayout(spec, true);
    const after = planLayout(current, true);
    const moved = current.layout !== spec.layout || JSON.stringify(after.image) !== JSON.stringify(before.image);
    if (moved && calmZone(after) !== null) regenerate = "La zone des textes a changé de place : la laisser calme.";
  }
  return { spec: current, applied, rejected, regenerate };
}
