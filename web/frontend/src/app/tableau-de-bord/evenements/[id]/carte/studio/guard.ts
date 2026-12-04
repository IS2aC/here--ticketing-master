import "server-only";
import { studioEnabled } from "@/creative-engine/server/studio/config";

// Routes du studio V2 : elles n'existent pas tant que CARD_STUDIO_ENABLED est faux (ADR-001, décision 2).
export const studioClosed = (): Response | null => (studioEnabled() ? null : new Response(null, { status: 404 }));

export const jobsPath = (eventId: string) => `/v1/events/${encodeURIComponent(eventId)}/card/studio/jobs`;
