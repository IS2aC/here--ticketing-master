import { eventType, type EventType } from "@/lib/event-types";

// Page de notation à l'aveugle (spécification § 13) : deux cartes par brief, A et B, sans dire laquelle vient
// de la V1 ou de la V2. Fichier HTML autonome, ouvert en local ; les notes restent dans le navigateur
// (localStorage) et se téléchargent en notes.json pour le calcul.

export interface Pair {
  readonly id: string;
  readonly type: string;
  readonly intent: string;
  /** Chemins relatifs des deux images, aux noms neutres. */
  readonly a: string;
  readonly b: string;
}

export const CRITERIA = [
  { id: "prestige", label: "Prestige" },
  { id: "lisibilite", label: "Lisibilité" },
  { id: "originalite", label: "Originalité" },
] as const;

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function card(pair: Pair, side: "a" | "b"): string {
  const name = (field: string) => `${pair.id}.${side}.${field}`;
  const scale = CRITERIA.map(
    (c) => `<fieldset><legend>${c.label}</legend>${[1, 2, 3, 4, 5]
      .map((n) => `<label><input type="radio" name="${name(c.id)}" value="${n}">${n}</label>`)
      .join("")}</fieldset>`,
  ).join("");
  return `<figure>
  <figcaption>Carte ${side.toUpperCase()}</figcaption>
  <img src="${escape(pair[side])}" alt="Carte ${side.toUpperCase()}" loading="lazy" width="1080" height="1350">
  ${scale}
  <fieldset><legend>L'enverriez-vous telle quelle ?</legend><label><input type="radio" name="${name("envoyable")}" value="oui">Oui</label><label><input type="radio" name="${name("envoyable")}" value="non">Non</label></fieldset>
</figure>`;
}

export function ratingPage(pairs: readonly Pair[]): string {
  const sections = pairs
    .map(
      (pair, i) => `<section data-pair="${escape(pair.id)}">
<h2>${i + 1} / ${pairs.length} · ${escape(eventType(pair.type as EventType).label)}</h2>
<p class="intent">Demande : « ${escape(pair.intent)} »</p>
<div class="cards">${card(pair, "a")}${card(pair, "b")}</div>
<fieldset class="pref"><legend>Laquelle préférez-vous ?</legend>
<label><input type="radio" name="${escape(pair.id)}.preference" value="a">A</label>
<label><input type="radio" name="${escape(pair.id)}.preference" value="b">B</label>
<label><input type="radio" name="${escape(pair.id)}.preference" value="egal">Égalité</label></fieldset>
</section>`,
    )
    .join("\n");
  return `<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Here! · notation à l'aveugle</title>
<style>
:root { color-scheme: light; font-family: system-ui, sans-serif; color: #1f1f1f; background: #f6f4ef; }
body { margin: 0 auto; max-width: 1100px; padding: 24px 16px 96px; line-height: 1.45; }
h1 { font-size: 24px; margin: 0 0 4px; } h2 { font-size: 18px; margin: 0; }
.lead { color: #555; margin: 0 0 24px; max-width: 70ch; }
section { background: #fff; border-radius: 12px; padding: 20px; margin: 0 0 24px; box-shadow: 0 1px 3px rgb(0 0 0 / .08); }
.intent { color: #555; margin: 4px 0 16px; }
.cards { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; }
figure { margin: 0; } figcaption { font-weight: 600; margin-bottom: 8px; }
img { width: 100%; height: auto; border-radius: 8px; display: block; background: #eee; }
fieldset { border: 0; padding: 0; margin: 10px 0 0; display: flex; flex-wrap: wrap; align-items: center; gap: 4px 12px; }
legend { float: left; min-width: 7.5em; font-size: 14px; color: #444; }
label { display: inline-flex; align-items: center; gap: 4px; min-height: 32px; cursor: pointer; }
.pref { margin-top: 18px; padding-top: 14px; border-top: 1px solid #eee; font-weight: 600; }
footer { position: fixed; inset: auto 0 0 0; background: #1f1f1f; color: #fff; padding: 12px 16px; display: flex; gap: 16px; justify-content: center; align-items: center; }
button { font: inherit; padding: 8px 16px; border-radius: 8px; border: 0; background: #fff; color: #1f1f1f; cursor: pointer; }
</style></head><body>
<h1>Notation à l'aveugle</h1>
<p class="lead">Pour chaque événement, deux cartes faites avec les mêmes informations. Notez chaque carte de 1 à 5, dites si vous l'enverriez telle quelle, puis choisissez votre préférée. Vos notes sont gardées dans ce navigateur ; à la fin, téléchargez-les.</p>
${sections}
<footer><span id="progress" aria-live="polite"></span><button type="button" id="export">Télécharger mes notes</button></footer>
<script>
const KEY = "here-bench-notes";
const notes = JSON.parse(localStorage.getItem(KEY) || "{}");
const set = (path, value) => { const [pair, ...rest] = path.split("."); let node = (notes[pair] ||= {}); while (rest.length > 1) node = (node[rest.shift()] ||= {}); node[rest[0]] = value; };
const get = (path) => path.split(".").reduce((n, k) => (n == null ? undefined : n[k]), notes);
for (const input of document.querySelectorAll("input[type=radio]")) {
  const stored = get(input.name);
  if (stored !== undefined && String(stored) === input.value) input.checked = true;
  input.addEventListener("change", () => { set(input.name, /^\\d$/.test(input.value) ? Number(input.value) : input.value); localStorage.setItem(KEY, JSON.stringify(notes)); progress(); });
}
function progress() {
  const pairs = document.querySelectorAll("section[data-pair]");
  const doneCount = [...pairs].filter((s) => notes[s.dataset.pair] && notes[s.dataset.pair].preference).length;
  document.getElementById("progress").textContent = doneCount + " / " + pairs.length + " comparaisons faites";
}
document.getElementById("export").addEventListener("click", () => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([JSON.stringify(notes, null, 2)], { type: "application/json" }));
  link.download = "notes.json";
  link.click();
});
progress();
</script>
</body></html>
`;
}
