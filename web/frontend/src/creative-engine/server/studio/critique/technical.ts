import type { CompileReport } from "../composition/compileDesign.ts";
import { SEAL_BOX } from "../composition/layouts.ts";
import { dimensions, readQr, toJpeg, type Region } from "./raster.ts";

// Contrôles techniques (spécification § 10) : bloquants et indépendants du score du critique. Une carte qui en
// rate un n'est jamais proposée, aussi belle soit-elle.

export type TechnicalCode = "size" | "contrast" | "qr" | "qr-whatsapp";

export interface TechnicalReport {
  readonly passed: boolean;
  readonly issues: readonly { readonly code: TechnicalCode; readonly message: string }[];
}

export const CARD_SIZE = { width: 1080, height: 1350 } as const;

/** Le sceau et 40 px autour, sur la carte : ce que cadre l'appareil de l'accueil. */
const SEAL_REGION: Region = {
  x: (SEAL_BOX.x - 40) / CARD_SIZE.width,
  y: (SEAL_BOX.y - 40) / CARD_SIZE.height,
  width: Math.min(SEAL_BOX.width + 80, CARD_SIZE.width - SEAL_BOX.x + 40) / CARD_SIZE.width,
  height: Math.min(SEAL_BOX.height + 80, CARD_SIZE.height - SEAL_BOX.y + 40) / CARD_SIZE.height,
};

/**
 * QR lu sur le fichier entier, sinon sur la zone du sceau de ce même fichier. jsQR cherche les repères du QR
 * dans toute l'image : une photo chargée le trompe parfois alors que le code lui-même se lit (banc V2b, 04/12).
 */
async function qrOnCard(bytes: Uint8Array): Promise<string | null> {
  return (await readQr(bytes)) ?? (await readQr(bytes, SEAL_REGION));
}

/**
 * `preview` : l'aperçu PNG avec l'invité d'exemple ; `qrValue` : ce que le QR du sceau d'aperçu doit contenir.
 * WhatsApp recompresse les images envoyées : le QR doit encore se lire à 720 px en JPEG qualité 60.
 */
export async function checkTechnical(preview: Uint8Array, report: CompileReport, qrValue: string): Promise<TechnicalReport> {
  const issues: { code: TechnicalCode; message: string }[] = [];
  const { width, height } = await dimensions(preview);
  if (width !== CARD_SIZE.width || height !== CARD_SIZE.height) issues.push({ code: "size", message: `Aperçu en ${width} × ${height}` });
  const unreadable = report.checks.filter((c) => !c.passed).map((c) => c.name);
  if (unreadable.length > 0) issues.push({ code: "contrast", message: `Contraste insuffisant : ${unreadable.join(", ")}` });
  if ((await qrOnCard(preview)) !== qrValue) issues.push({ code: "qr", message: "QR illisible sur la carte" });
  else if ((await qrOnCard(await toJpeg(preview, 720, 0.6))) !== qrValue) issues.push({ code: "qr-whatsapp", message: "QR illisible après compression WhatsApp" });
  return { passed: issues.length === 0, issues };
}
