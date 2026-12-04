"use client";

import { useCallback, useEffect, useState } from "react";
import type { CreativeDocument } from "../../domain/document/types.ts";
import { createId, type Id } from "../../domain/ids.ts";
import { createDocumentWithImages } from "../../editor/persistence.ts";
import type { CardFacts } from "../proposals/charter.ts";
import styles from "../HereCardEditor.module.css";

// Studio Here! (Creative Engine V2, phase 5) : l'organisateur décrit sa carte, le studio compose 1 à 3 cartes
// complètes en arrière-plan (job durable : on peut fermer, recharger, revenir), puis il en choisit une, qui
// s'ouvre dans l'éditeur, entièrement modifiable. Rien n'est envoyé aux invités sans sa validation.

type Stage = "directing" | "planning" | "generating" | "composing" | "reviewing";

interface Job {
  readonly id: string;
  readonly mode: "express" | "studio";
  readonly status: "queued" | "running" | "completed" | "failed" | "cancelled";
  readonly stage: Stage | null;
  readonly error: string | null;
  readonly quality: "ok" | "below-threshold" | "unreviewed" | null;
  readonly candidates: readonly { index: number; name: string; rationale: string; preview: string }[];
}

const STAGES: readonly { id: Stage; label: string }[] = [
  { id: "directing", label: "Pistes de direction artistique" },
  { id: "planning", label: "Mise en page" },
  { id: "generating", label: "Création de l'image" },
  { id: "composing", label: "Composition et contrôles" },
  { id: "reviewing", label: "Relecture par le directeur artistique" },
];

const MODES = [
  { id: "express", title: "Express", detail: "Une carte, en une minute environ" },
  { id: "studio", title: "Studio", detail: "Trois cartes à comparer, en quelques minutes" },
] as const;

const POLL_MS = 2500;

type View = { kind: "loading" } | { kind: "form" } | { kind: "job"; job: Job };

export function StudioPanel({ baseUrl, facts, onClose }: { baseUrl: string; facts: CardFacts; onClose: () => void }) {
  const studioUrl = `${baseUrl}/studio`;
  const [view, setView] = useState<View>({ kind: "loading" });
  const [mode, setMode] = useState<"express" | "studio">("express");
  const [intent, setIntent] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const active = view.kind === "job" && (view.job.status === "queued" || view.job.status === "running");

  const refresh = useCallback(async (): Promise<Job | null> => {
    const response = await fetch(studioUrl, { cache: "no-store" });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(String(response.status));
    return (await response.json()) as Job;
  }, [studioUrl]);

  // Reprise : la dernière demande de l'événement, où qu'elle en soit.
  useEffect(() => {
    let alive = true;
    refresh()
      .then((job) => {
        if (alive) setView(job ? { kind: "job", job } : { kind: "form" });
      })
      .catch(() => alive && setView({ kind: "form" }));
    return () => {
      alive = false;
    };
  }, [refresh]);

  // Suivi tant que la demande est en file ou en cours.
  useEffect(() => {
    if (!active) return;
    let alive = true;
    const timer = setTimeout(() => {
      refresh()
        .then((job) => alive && job && setView({ kind: "job", job }))
        .catch(() => undefined);
    }, POLL_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [active, view, refresh]);

  async function start() {
    setBusy("start");
    setNotice(null);
    try {
      const response = await fetch(studioUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode, intent }),
      });
      const body = (await response.json().catch(() => null)) as (Job & { detail?: { message?: string } }) | null;
      if (!response.ok || !body) {
        setNotice(body?.detail?.message ?? "La demande n'a pas pu partir. Réessayez dans un instant.");
        return;
      }
      setView({ kind: "job", job: body });
    } finally {
      setBusy(null);
    }
  }

  async function cancel(job: Job) {
    setBusy("cancel");
    const response = await fetch(`${studioUrl}/${encodeURIComponent(job.id)}/annuler`, { method: "POST" }).catch(() => null);
    if (response?.ok) setView({ kind: "job", job: (await response.json()) as Job });
    setBusy(null);
  }

  async function use(job: Job, index: number) {
    setBusy(`use-${index}`);
    setNotice(null);
    try {
      const jobUrl = `${studioUrl}/${encodeURIComponent(job.id)}`;
      const response = await fetch(`${jobUrl}/cartes/${index}`);
      if (!response.ok) throw new Error(String(response.status));
      const card = (await response.json()) as { document: CreativeDocument; images: Record<Id, string> };
      const images = new Map<Id, Blob>();
      for (const [assetId, name] of Object.entries(card.images)) {
        const file = await fetch(`${jobUrl}/fichiers/${encodeURIComponent(name)}`);
        if (!file.ok) throw new Error(String(file.status));
        images.set(assetId, await file.blob());
      }
      // Nouvel identifiant : la même carte choisie deux fois reste une nouvelle carte, sans conflit.
      const created = await createDocumentWithImages({ ...card.document, id: createId() }, images);
      if (created.ok) {
        onClose();
        return;
      }
      setNotice(created.error.message);
    } catch {
      setNotice("Cette carte n'a pas pu être ouverte. Réessayez.");
    } finally {
      setBusy(null);
    }
  }

  const tribute = facts.type === "funerailles";

  return (
    <div className={styles.proposalsBackdrop} role="presentation" onClick={busy ? undefined : onClose}>
      <div
        className={styles.proposals}
        role="dialog"
        aria-modal="true"
        aria-labelledby="studio-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className={styles.qrHeader}>
          <div>
            <h2 id="studio-title" className={styles.proposalsTitle}>
              Studio Here! <span className={styles.startFree}>bêta</span>
            </h2>
            <p className={styles.proposalsLead}>
              Une direction artistique, une image et une mise en page pensées ensemble, puis relues avant de vous être
              proposées. La date, le lieu et le nom de chaque invité viennent de Here!.
            </p>
          </div>
          <button type="button" className={styles.qrClose} onClick={onClose} disabled={busy !== null}>
            Fermer
          </button>
        </div>

        {view.kind === "loading" && (
          <p className={styles.proposalsStatus} role="status">
            Chargement…
          </p>
        )}

        {view.kind === "form" && (
          <div className={styles.startBody}>
            <label htmlFor="studio-intent" className={styles.startLabel}>
              Ce que vous imaginez (facultatif)
            </label>
            <textarea
              id="studio-intent"
              className={styles.startPrompt}
              rows={3}
              maxLength={600}
              value={intent}
              placeholder="Ambiance, couleurs, matières… ou laissez Here! choisir."
              onChange={(event) => setIntent(event.target.value)}
              disabled={busy !== null}
            />
            <div className={styles.studioModes} role="radiogroup" aria-label="Nombre de cartes">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="radio"
                  aria-checked={mode === m.id}
                  className={styles.studioMode}
                  onClick={() => setMode(m.id)}
                  disabled={busy !== null}
                >
                  <span className={styles.proposalName}>{m.title}</span>
                  <span className={styles.proposalDirection}>{m.detail}</span>
                </button>
              ))}
            </div>
            {tribute ? (
              <p className={styles.qrNote}>
                Hommage avec un portrait : utilisez « Créer avec l&apos;IA », qui pose le portrait sans l&apos;envoyer à
                l&apos;IA. Le studio compose des cartes sans portrait ni personnage.
              </p>
            ) : null}
            <div className={styles.proposalsFooter}>
              <p className={styles.qrNote}>Vous pouvez fermer cette fenêtre : la création continue.</p>
              <button type="button" className={styles.proposalUse} disabled={busy !== null} onClick={() => void start()}>
                {busy === "start" ? "Envoi…" : intent.trim() ? "Composer mes cartes" : "Laisser Here! choisir"}
              </button>
            </div>
          </div>
        )}

        {view.kind === "job" && active && <Progress job={view.job} busy={busy} onCancel={() => void cancel(view.job)} />}

        {view.kind === "job" && view.job.status === "completed" && (
          <>
            {view.job.quality === "below-threshold" ? (
              <p className={styles.qrNote}>Ces cartes sont prêtes, mais vous pouvez demander mieux : relancez avec une autre idée.</p>
            ) : null}
            <ul className={styles.proposalsGrid}>
              {view.job.candidates.map((c) => (
                <li key={c.index} className={styles.proposal}>
                  <img
                    src={`${studioUrl}/${encodeURIComponent(view.job.id)}/fichiers/${encodeURIComponent(c.preview)}`}
                    alt={`Aperçu de la carte « ${c.name} »`}
                    className={styles.proposalImage}
                  />
                  <div className={styles.proposalMeta}>
                    <span className={styles.proposalName}>{c.name}</span>
                  </div>
                  <p className={styles.studioRationale}>{c.rationale}</p>
                  <button
                    type="button"
                    className={styles.proposalUse}
                    disabled={busy !== null}
                    onClick={() => void use(view.job, c.index)}
                  >
                    {busy === `use-${c.index}` ? "Ouverture…" : "Utiliser cette carte"}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}

        {view.kind === "job" && (view.job.status === "failed" || view.job.status === "cancelled") && (
          <p className={styles.proposalsStatus} role="status">
            {view.job.status === "cancelled" ? "Création annulée." : (view.job.error ?? "La création a échoué.")}
          </p>
        )}

        {notice ? (
          <p className={styles.proposalsStatus} role="alert">
            {notice}
          </p>
        ) : null}

        {view.kind === "job" && !active && (
          <div className={styles.proposalsFooter}>
            <p className={styles.qrNote}>Utiliser une carte remplace la carte en cours. Tout reste modifiable ensuite.</p>
            <button type="button" className={styles.proposalsAgain} disabled={busy !== null} onClick={() => setView({ kind: "form" })}>
              Nouvelle création
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

function Progress({ job, busy, onCancel }: { job: Job; busy: string | null; onCancel: () => void }) {
  const current = job.status === "queued" ? -1 : STAGES.findIndex((s) => s.id === job.stage);
  return (
    <div className={styles.startBody}>
      <p className={styles.proposalsLead} role="status" aria-live="polite">
        {job.status === "queued"
          ? "Votre demande est en file, elle démarre dans un instant."
          : `${STAGES[current]?.label ?? "Création"}…`}
      </p>
      <ol className={styles.studioSteps}>
        {STAGES.map((stage, i) => (
          <li key={stage.id} data-state={i < current ? "done" : i === current ? "current" : "todo"}>
            {stage.label}
          </li>
        ))}
      </ol>
      <div className={styles.proposalsFooter}>
        <p className={styles.qrNote}>
          {job.mode === "studio" ? "Trois cartes : quelques minutes." : "Une carte : une minute environ."} Vous pouvez fermer
          cette fenêtre.
        </p>
        <button type="button" className={styles.proposalsAgain} disabled={busy !== null} onClick={onCancel}>
          {busy === "cancel" ? "Annulation…" : "Annuler"}
        </button>
      </div>
    </div>
  );
}
