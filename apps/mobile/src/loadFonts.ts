import { SinusFont } from "@masterservices/sinusengine/typography";
import { fontBytes } from "./generated/fonts";

/** Version pour navigateur : les polices sont dans la page. */
export async function loadFonts() {
  return { literata: new SinusFont(fontBytes("literata")), inter: new SinusFont(fontBytes("inter")) };
}
