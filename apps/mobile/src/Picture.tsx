import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Fonts } from "./checks";
import { animation, image } from "./methods";
import type { Frame, Method, SceneName } from "./methods";
import { loadNative, NativeView } from "./nativeDrawing";
import type { Loaded } from "./nativeDrawing";

/** Ancien affichage : react-native-svg. Nouvel affichage : modules/sinus-drawing. */
export type Display = "ancien" | "nouveau";
export type Shown = { readonly frames: Frame[] } | { readonly source: number; readonly params: number[] };

export interface Source {
  readonly native: Loaded | null;
  at(t: number): Shown;
}

/** `native` reste null si le nouvel affichage est impossible : la source dessine alors avec l'ancien. */
export function openSource(name: SceneName, method: Method, display: Display, fonts: Fonts): Source {
  const native = display === "nouveau" ? loadNative(name, fonts) : null;
  if (native) return { native, at: (t) => ({ source: native.id, params: native.params(t) }) };
  const frames = animation(name, method, fonts);
  return { native: null, at: (t) => ({ frames: image(frames, t) }) };
}

export function Picture({ shown, label, onFailure }: { shown: Shown | null; label: string; onFailure: (message: string) => void }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      {shown && "source" in shown && NativeView
        ? <NativeView style={StyleSheet.absoluteFill} source={shown.source} params={shown.params} onFailure={(e) => onFailure(e.nativeEvent.message)} />
        : <Svg width="100%" height="100%" viewBox="0 0 800 450">{shown && "frames" in shown && shown.frames.map((p, i) => <Path key={i} d={p.d} fill={p.fill} />)}</Svg>}
    </View>
  );
}
