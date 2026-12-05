import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics/analytics";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Apporteurs d'affaires · Here!",
  description: "Le programme apporteurs d'affaires de Here! arrive bientôt.",
  alternates: { canonical: "/apporteurs-affaires" },
};

export default function ApporteursAffaires() {
  return (
    <main className="relative flex min-h-dvh flex-1 flex-col items-center justify-center overflow-hidden bg-ink px-6 py-16 text-center text-white">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 h-[560px] w-[560px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-red/25 blur-[120px]"
      />
      <div className="relative flex max-w-xl flex-col items-center gap-8">
        <Image src="/brand/logo-negatif.svg" alt="Here!" width={180} height={77} priority />
        <span className="rounded-full border border-white/20 px-4 py-1.5 text-[13px] font-semibold uppercase tracking-[0.18em] text-white/70">
          Apporteurs d&apos;affaires
        </span>
        <h1 className="font-heading text-[clamp(56px,11vw,112px)] font-extrabold leading-none tracking-tight">
          Bientôt<span className="text-red">.</span>
        </h1>
        <p className="max-w-md text-[17px] leading-relaxed text-white/70">
          Vous recommandez Here! autour de vous ? Le programme des apporteurs d&apos;affaires se prépare. Revenez très vite.
        </p>
        <Link
          href="/"
          className="rounded-full bg-white px-6 py-3 text-[15px] font-semibold text-ink transition-colors hover:bg-white/85 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Revenir à l&apos;accueil
        </Link>
      </div>
      <Suspense fallback={null}>
        <Analytics />
      </Suspense>
    </main>
  );
}
