import type { Metadata } from "next";
import { Suspense } from "react";
import { BackToDashboard } from "@/components/back-link";
import { getNextPlan } from "@/lib/events";
import { createEvent } from "../actions";
import { EMPTY_EVENT, EventForm } from "../event-form";
import { Steps } from "../steps";
import { PlanNotice } from "./plan-notice";

export const metadata: Metadata = { title: "Créer un événement · Here!" };

export default function NewEventPage() {
  return (
    <>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <BackToDashboard />
          <h1 className="font-heading text-[26px] font-bold tracking-[-0.01em]">Créer un événement</h1>
        </div>
        <Steps current={1} />
      </header>
      <Suspense fallback={<div className="h-[520px] max-w-3xl rounded-lg bg-background" aria-busy="true" />}>
        <NewEvent />
      </Suspense>
    </>
  );
}

async function NewEvent() {
  // Sans réponse de l'API, le formulaire s'affiche quand même : la création redira ce qui bloque.
  const next = await getNextPlan().catch(() => null);
  return (
    <>
      {next ? <PlanNotice next={next} /> : null}
      {next && !next.plan ? null : (
        <EventForm action={createEvent} initial={EMPTY_EVENT} submitLabel="Créer l'événement" pendingLabel="Création…" />
      )}
    </>
  );
}
