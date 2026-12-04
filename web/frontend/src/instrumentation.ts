// Démarrage du serveur Next. Le worker du studio de cartes V2 ne tourne que dans le service qui le demande
// (STUDIO_WORKER=true, voir docker-compose.yml) : le frontend public ne réclame aucun job.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.STUDIO_WORKER !== "true") return;
  const { startStudioWorker } = await import("./creative-engine/server/studio/worker/loop.ts");
  startStudioWorker();
}
