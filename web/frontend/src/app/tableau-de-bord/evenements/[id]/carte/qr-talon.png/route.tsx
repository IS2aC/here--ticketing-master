import { parseQrStyle } from "@/lib/card/qr";
import { sampleStubQr } from "@/lib/card/sampleSeal";

// QR code d'exemple du talon de billet (cartes du studio V2), affiché dans l'éditeur à la place de celui de chaque
// invité. Mêmes paramètres que sceau.png : ?points=, ?coins=, ?couleur=.
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams;
  const style = parseQrStyle({ dots: query.get("points"), corners: query.get("coins"), color: query.get("couleur") });
  return sampleStubQr(style, { "Cache-Control": "private, max-age=86400" });
}
