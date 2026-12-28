import { SinusFont } from "@masterservices/sinusengine/typography";
import inter from "@masterservices/sinusengine/fonts/inter.snf";
import literata from "@masterservices/sinusengine/fonts/literata.snf";
import { Asset } from "expo-asset";
import { File } from "expo-file-system";

/** Lit les polices comme des fichiers de l'application, sans réseau une fois installée. */
export async function loadFonts() {
  const read = async (module: number) => {
    const asset = await Asset.fromModule(module).downloadAsync();
    return new SinusFont(await new File(asset.localUri!).bytes());
  };
  const [a, b] = await Promise.all([read(literata), read(inter)]);
  return { literata: a, inter: b };
}
