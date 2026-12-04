import { relay } from "../../../relay";
import { jobsPath, studioClosed } from "../../guard";

export async function POST(_request: Request, { params }: RouteContext<"/tableau-de-bord/evenements/[id]/carte/studio/[jobId]/annuler">) {
  const closed = studioClosed();
  if (closed) return closed;
  const { id, jobId } = await params;
  return relay(`${jobsPath(id)}/${encodeURIComponent(jobId)}/cancel`, { method: "POST" });
}
