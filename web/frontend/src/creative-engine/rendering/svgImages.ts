import type { ImageAsset } from "../domain/document/types.ts";
import type { HexColor, ImageElement } from "../domain/elements/types.ts";
import { sanitizeSvg } from "../persistence/svgFiles.ts";
import { recolorSvg } from "./svgRecolor.ts";

// Images SVG teintées : le fichier est relu, nettoyé, recoloré (svgRecolor.ts), puis servi par une URL blob:.
// Une même image dans une même teinte n'est préparée qu'une fois, pour l'écran comme pour l'export.
// Sans React : le serveur du studio V2 importe ce module (le crochet est dans useTintedUrl.ts).

const tinted = new Map<string, Promise<string | null>>();

/** Teinte à appliquer à l'image d'un élément ; null : couleurs d'origine (ou image matricielle). */
export function tintOf(element: ImageElement, asset: ImageAsset | undefined): HexColor | null {
  return asset?.mimeType === "image/svg+xml" && element.tint ? element.tint : null;
}

/** Clé de l'image décodée d'un élément : sa ressource, et sa teinte s'il en a une. */
export function imageKey(element: ImageElement, asset: ImageAsset | undefined): string {
  const tint = tintOf(element, asset);
  return tint ? `${element.assetId}|${tint}` : element.assetId;
}

/** URL du SVG recoloré dans `tint` ; null si le fichier est illisible. */
export function tintedSvgUrl(url: string, tint: HexColor): Promise<string | null> {
  const key = `${url}|${tint}`;
  let promise = tinted.get(key);
  if (!promise) {
    promise = fetch(url)
      .then((response) => (response.ok ? response.text() : null))
      .then((text) => {
        const clean = text ? sanitizeSvg(text) : null;
        if (!clean) return null;
        return URL.createObjectURL(new Blob([recolorSvg(clean, tint)], { type: "image/svg+xml" }));
      })
      .catch(() => null);
    tinted.set(key, promise);
  }
  return promise;
}
