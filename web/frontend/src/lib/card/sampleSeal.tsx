/* eslint-disable @next/next/no-img-element -- Satori dessine une image : <img> est le seul moyen d'y placer le QR code. */
import { ImageResponse } from "next/og";
import { SAMPLE_CODE } from "./data";
import { cardFonts } from "./fonts";
import { STUB } from "./layout";
import { qrMatrix, SAMPLE_QR_VALUE, styledQrSvg, type QrStyle } from "./qr";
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

/** QR code d'exemple du talon de billet : la tuile blanche seule, quatre modules de marge, comme StubAccess. */
export async function sampleStubQr(style: QrStyle, headers?: Record<string, string>): Promise<ImageResponse> {
  const qr = svgUri(styledQrSvg(SAMPLE_QR_VALUE, style));
  const { size } = STUB.qr;
  const pad = Math.ceil((size * 4) / (qrMatrix(SAMPLE_QR_VALUE, style).size + 8));
  return new ImageResponse(
    (
      <div style={{ display: "flex", width: size, height: size, background: "#FFFFFF", padding: pad }}>
        <img src={qr} width={size - 2 * pad} height={size - 2 * pad} alt="" />
      </div>
    ),
    { width: size, height: size, headers },
  );
}
