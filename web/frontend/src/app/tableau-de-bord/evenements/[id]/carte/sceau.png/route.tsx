import { parseQrStyle } from "@/lib/card/qr";
import { sampleSeal } from "@/lib/card/sampleSeal";

// Sceau Here! d'exemple (QR code fictif), affiché dans l'éditeur à la place du QR code de chaque invité.
// ?points=, ?coins=, ?couleur= : style du QR code (lib/card/qr.ts).
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const style = parseQrStyle({ dots: query.get("points"), corners: query.get("coins"), color: query.get("couleur") });
  return sampleSeal(style, { "Cache-Control": "private, max-age=86400" });
}
