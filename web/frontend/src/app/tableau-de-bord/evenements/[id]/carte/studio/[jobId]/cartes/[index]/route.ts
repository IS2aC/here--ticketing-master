import { relay } from "../../../../relay";
import { jobsPath, studioClosed } from "../../../guard";

// Document éditable d'une carte proposée, et le fichier de chacune de ses images.
export async function GET(_request: Request, { params }: RouteContext<"/tableau-de-bord/evenements/[id]/carte/studio/[jobId]/cartes/[index]">) {
  const closed = studioClosed();
  if (closed) return closed;
  const { id, jobId, index } = await params;
  if (!/^\d{1,2}$/.test(index)) return new Response(null, { status: 404 });
  return relay(`${jobsPath(id)}/${encodeURIComponent(jobId)}/candidates/${index}`);
}
