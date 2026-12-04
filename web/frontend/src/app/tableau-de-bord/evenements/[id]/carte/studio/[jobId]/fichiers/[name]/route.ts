import { relay } from "../../../../relay";
import { jobsPath, studioClosed } from "../../../guard";

// Aperçus et images d'une demande : relayés tels quels (type et cache donnés par l'API).
export async function GET(_request: Request, { params }: RouteContext<"/tableau-de-bord/evenements/[id]/carte/studio/[jobId]/fichiers/[name]">) {
  const closed = studioClosed();
  if (closed) return closed;
  const { id, jobId, name } = await params;
  if (!/^[a-z0-9][a-z0-9.-]{0,95}$/.test(name)) return new Response(null, { status: 404 });
  return relay(`${jobsPath(id)}/${encodeURIComponent(jobId)}/files/${name}`);
}
