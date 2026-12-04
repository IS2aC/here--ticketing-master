import { useEffect, useState } from "react";
import type { HexColor } from "../domain/elements/types.ts";
import { tintedSvgUrl } from "./svgImages.ts";

/** URL à afficher pour l'image d'un élément : l'originale, ou sa version teintée une fois prête. */
export function useTintedUrl(url: string | null, tint: HexColor | null): string | null {
  const [ready, setReady] = useState<{ key: string; url: string | null } | null>(null);
  const key = url && tint ? `${url}|${tint}` : null;
  useEffect(() => {
    if (!key || !url || !tint) return;
    let active = true;
    void tintedSvgUrl(url, tint).then((result) => {
      if (active) setReady({ key, url: result });
    });
    return () => {
      active = false;
    };
  }, [key, url, tint]);
  if (!key) return url;
  // Pendant la préparation : l'originale, pour ne pas faire clignoter l'élément.
  return ready?.key === key ? ready.url : url;
}
