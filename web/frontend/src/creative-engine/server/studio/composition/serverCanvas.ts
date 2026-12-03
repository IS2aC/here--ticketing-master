import "server-only";
import { prepareNodeCanvas } from "../../../rendering/konva/nodeCanvas.ts";
import { fontRegistry } from "./fontRegistry.ts";

// Rendu et mesure côté serveur avec les polices du registre (voir rendering/konva/nodeCanvas.ts).
export function prepareServerCanvas(): void {
  prepareNodeCanvas(fontRegistry().map((font) => ({ family: font.id, files: font.faces.map((face) => face.file) })));
}
