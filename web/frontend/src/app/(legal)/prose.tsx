import type { ReactNode } from "react";

// Briques de mise en forme des pages légales.

export function Title({ children, intro }: { children: ReactNode; intro?: ReactNode }) {
  return (
    <div className="mb-10">
      <h1 className="font-heading text-[clamp(32px,6vw,44px)] font-extrabold leading-tight tracking-tight">{children}</h1>
      {intro ? <p className="mt-4 text-[18px] leading-relaxed text-text-muted">{intro}</p> : null}
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h2 className="font-heading text-[22px] font-bold leading-snug">{title}</h2>
      <div className="mt-3 flex flex-col gap-3 text-[17px] leading-relaxed [&_a]:font-semibold [&_a]:text-accent-text [&_a:hover]:underline [&_li]:pl-1 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-6">
        {children}
      </div>
    </section>
  );
}

/** Une information de l'éditeur, ou « à compléter » bien visible tant qu'elle manque (voir lib/legal.ts). */
export function Fill({ value, what }: { value: string | null; what: string }) {
  if (value) return <>{value}</>;
  return <mark className="rounded-sm bg-red/10 px-1.5 py-0.5 font-semibold text-error">[{what} : à compléter]</mark>;
}

export function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-border py-3 sm:grid-cols-[220px_1fr] sm:gap-4">
      <dt className="font-semibold">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
