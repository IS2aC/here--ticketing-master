"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import type { RegisterState } from "./actions";

type Action = (state: RegisterState, formData: FormData) => Promise<RegisterState>;

// Page publique : textes en 17 px minimum, champs et boutons de 56 px (DESIGN.md, « l'invité a peut-être 70 ans »).
const big =
  "flex h-14 w-full items-center justify-center rounded-full px-6 font-heading text-[17px] font-semibold transition-[opacity,transform] duration-150 enabled:hover:opacity-90 enabled:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60";
const input =
  "h-14 w-full rounded-md bg-background px-4 text-[17px] shadow-[inset_0_0_0_1.5px_var(--color-border)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-primary)] aria-invalid:shadow-[inset_0_0_0_2px_var(--color-error)]";

function Choice({ value, checked, onChange, children }: { value: string; checked: boolean; onChange: () => void; children: string }) {
  return (
    <label
      className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-md px-4 py-3 text-[17px] ${
        checked ? "font-semibold shadow-[inset_0_0_0_2px_var(--color-primary)]" : "shadow-[inset_0_0_0_1.5px_var(--color-border)]"
      }`}
    >
      <input
        type="radio"
        name="attending"
        value={value}
        checked={checked}
        onChange={onChange}
        className="size-5 accent-[var(--color-primary)]"
      />
      {children}
    </label>
  );
}

export function RegisterForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, {});
  const v = state.values ?? {};
  const [attending, setAttending] = useState(v.attending ?? "");
  const [count, setCount] = useState(Number(v.seats) || 1);
  const error = (field: RegisterState["field"]) => (state.field === field ? state.message : undefined);

  return (
    <form action={formAction} className="grid gap-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-2 text-[17px]">
          Prénom
          <input
            name="first_names"
            autoComplete="given-name"
            maxLength={100}
            defaultValue={v.first_names}
            className={input}
            aria-invalid={Boolean(error("last_name"))}
          />
        </label>
        <label className="grid gap-2 text-[17px]">
          Nom
          <input
            name="last_name"
            autoComplete="family-name"
            maxLength={100}
            defaultValue={v.last_name}
            className={input}
            aria-invalid={Boolean(error("last_name"))}
          />
        </label>
      </div>
      {error("last_name") ? (
        <p role="alert" className="-mt-2 text-[17px] text-error">
          {error("last_name")}
        </p>
      ) : null}
      <label className="grid gap-2 text-[17px]">
        Numéro WhatsApp
        <span className="text-text-muted">Votre carte d&apos;invitation y sera envoyée.</span>
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          maxLength={40}
          placeholder="07 07 12 34 56"
          defaultValue={v.phone}
          className={input}
          aria-invalid={Boolean(error("phone"))}
        />
      </label>
      {error("phone") ? (
        <p role="alert" className="-mt-2 text-[17px] text-error">
          {error("phone")}
        </p>
      ) : null}

      <fieldset className="grid gap-3">
        <legend className="mb-2 text-[17px]">Serez-vous présent ?</legend>
        <Choice value="oui" checked={attending === "oui"} onChange={() => setAttending("oui")}>
          Oui, je viendrai
        </Choice>
        <Choice value="non" checked={attending === "non"} onChange={() => setAttending("non")}>
          Non, je ne pourrai pas venir
        </Choice>
      </fieldset>

      {attending === "oui" ? (
        <div className="flex items-center justify-between gap-4 rounded-lg bg-surface px-5 py-4">
          <p className="text-[17px]">
            Personnes
            <span className="block text-text-muted">Vous compris</span>
          </p>
          <input type="hidden" name="seats" value={count} />
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Une personne de moins"
              disabled={count <= 1}
              onClick={() => setCount(count - 1)}
              className="flex size-12 items-center justify-center rounded-full bg-background text-[22px] font-semibold shadow-[inset_0_0_0_1.5px_var(--color-border)] enabled:hover:bg-surface disabled:opacity-40"
            >
              −
            </button>
            <span className="w-8 text-center font-data text-[22px] font-semibold tabular-nums" aria-live="polite">
              {count}
            </span>
            <button
              type="button"
              aria-label="Une personne de plus"
              disabled={count >= 20}
              onClick={() => setCount(count + 1)}
              className="flex size-12 items-center justify-center rounded-full bg-background text-[22px] font-semibold shadow-[inset_0_0_0_1.5px_var(--color-border)] enabled:hover:bg-surface disabled:opacity-40"
            >
              +
            </button>
          </div>
        </div>
      ) : null}

      <label className="grid gap-2 text-[17px]">
        Un mot pour l&apos;organisateur (facultatif)
        <textarea
          name="message"
          rows={3}
          maxLength={500}
          defaultValue={v.message}
          className="w-full rounded-md bg-background px-4 py-3 text-[17px] shadow-[inset_0_0_0_1.5px_var(--color-border)] outline-none focus:shadow-[inset_0_0_0_2px_var(--color-primary)]"
        />
      </label>

      {state.message && !state.field ? (
        <p role="alert" className="rounded-md bg-surface px-4 py-3 text-[17px] text-error">
          {state.message}
        </p>
      ) : null}
      <button type="submit" disabled={pending || !attending} className={`${big} bg-primary text-on-primary hover:bg-primary-hover`}>
        {pending ? "Envoi…" : "Envoyer ma demande"}
      </button>
      <p className="text-center text-[14px] leading-snug text-text-muted">
        Votre nom et votre numéro sont transmis à l&apos;organisateur, pour cet événement seulement.{" "}
        <Link href="/confidentialite" className="underline underline-offset-2 hover:text-text">
          Confidentialité
        </Link>
      </p>
    </form>
  );
}
