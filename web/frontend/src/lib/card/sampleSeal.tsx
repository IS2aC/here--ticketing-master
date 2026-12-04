import { ImageResponse } from "next/og";
import { SAMPLE_CODE } from "./data";
import { cardFonts } from "./fonts";
import { SAMPLE_QR_VALUE, styledQrSvg, type QrStyle } from "./qr";
import { CompactSeal, SEAL_SIZE } from "./seal";
import { svgUri } from "./svg";

// Sceau Here! d'exemple (QR code fictif) : celui que l'éditeur affiche à la place du QR code de chaque invité, et
// que le studio V2 pose dans ses aperçus. Dessiné par le même composant que la carte envoyée.
export async function sampleSeal(style: QrStyle, headers?: Record<string, string>): Promise<ImageResponse> {
  const qr = svgUri(styledQrSvg(SAMPLE_QR_VALUE, style));
  return new ImageResponse(
    (
      <div style={{ display: "flex", position: "relative", width: SEAL_SIZE.width, height: SEAL_SIZE.height, fontFamily: "Poppins" }}>
        <CompactSeal qr={qr} code={SAMPLE_CODE} left={0} top={0} />
      </div>
    ),
    { ...SEAL_SIZE, fonts: await cardFonts(), headers },
  );
}
