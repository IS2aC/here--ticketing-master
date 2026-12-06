import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Analytics } from "@/components/analytics/analytics";
import { LegalNav } from "./nav";
import { LEGAL } from "@/lib/legal";

// Pages légales : texte long, lisible, sur fond clair ; un menu passe d'une page à l'autre.
export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-background">
      <header className="border-b border-border">
        <div className="mx-auto flex w-full max-w-[760px] flex-wrap items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <Link href="/" className="rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
            <Image src="/brand/logo-principal.svg" alt="Here! · Ticketing Master" width={128} height={55} preload className="h-auto w-[112px] sm:w-[128px]" />
          </Link>
          <LegalNav />
        </div>
      </header>
      <main className="mx-auto w-full max-w-[760px] flex-1 px-5 py-10 sm:px-8 sm:py-14">{children}</main>
      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-[760px] flex-wrap justify-between gap-2 px-5 py-6 text-[15px] text-text-muted sm:px-8">
          <p>Mis à jour le {LEGAL.updated}</p>
          <Link href="/" className="font-semibold text-accent-text hover:underline">
            Revenir à l&apos;accueil
          </Link>
        </div>
      </footer>
      <Suspense fallback={null}>
        <Analytics />
      </Suspense>
    </div>
  );
}
