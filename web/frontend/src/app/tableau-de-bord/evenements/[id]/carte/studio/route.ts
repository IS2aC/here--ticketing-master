import { storedBrief } from "@/creative-engine/server/studio/worker/brief";
import { cardFacts } from "@/lib/card/proposals";
import { getEvent } from "@/lib/events";
import { relay } from "../relay";
import { jobsPath, studioClosed } from "./guard";

// Studio de cartes V2 : créer une demande (le worker la traite), et suivre la dernière.
// Les faits de l'événement sont lus ici, par la session de l'organisateur, et figés dans la demande.

export async function POST(request: Request, { params }: RouteContext<"/tableau-de-bord/evenements/[id]/carte/studio">) {
  const closed = studioClosed();
  if (closed) return closed;
  const event = await getEvent((await params).id);
  const body = (await request.json().catch(() => null)) as { mode?: unknown; intent?: unknown; portrait?: unknown } | null;
  const mode = body?.mode === "studio" ? "studio" : "express";
  const intent = typeof body?.intent === "string" ? body.intent : "";
  const brief = storedBrief(cardFacts(event), intent, body?.portrait === true);
  return relay(jobsPath(event.id), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ mode, brief }),
  });
}

export async function GET(_request: Request, { params }: RouteContext<"/tableau-de-bord/evenements/[id]/carte/studio">) {
  const closed = studioClosed();
  if (closed) return closed;
  return relay(`${jobsPath((await params).id)}/latest`);
}
