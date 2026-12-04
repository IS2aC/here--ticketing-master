import { useEffect, useState } from "react";
import type { TextStyle } from "../domain/elements/types.ts";
import { ensureFont, fontKey, isFontSettled } from "./fonts.ts";

/** Vrai quand la police du style peut être utilisée pour mesurer et dessiner. */
export function useFontReady(style: Pick<TextStyle, "fontFamily" | "fontWeight" | "fontStyle">): boolean {
  const { fontFamily, fontWeight, fontStyle } = style;
  const key = fontKey(style);
  const [readyKey, setReadyKey] = useState(() => (isFontSettled(key) ? key : null));

  useEffect(() => {
    if (isFontSettled(key)) return;
    let active = true;
    void ensureFont({ fontFamily, fontWeight, fontStyle }).then(() => {
      if (active) setReadyKey(key);
    });
    return () => {
      active = false;
    };
  }, [key, fontFamily, fontWeight, fontStyle]);

  return isFontSettled(key) || readyKey === key;
}
