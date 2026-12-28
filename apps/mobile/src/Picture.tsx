import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Frame } from "./methods";
import { NativeView } from "./nativeDrawing";

/** Ce que reçoit l'affichage : des tracés en texte (react-native-svg), ou quelques nombres (modules/sinus-drawing). */
export type Shown = readonly Frame[] | { readonly source: number; readonly params: number[] };

export function Picture({ shown, label, onFailure }: { shown: Shown; label: string; onFailure?: (message: string) => void }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      {"source" in shown
        ? NativeView && <NativeView style={StyleSheet.absoluteFill} source={shown.source} params={shown.params} onFailure={(e) => onFailure?.(e.nativeEvent.message)} />
        : <Svg width="100%" height="100%" viewBox="0 0 800 450">{shown.map((p, i) => <Path key={i} d={p.d} fill={p.fill} />)}</Svg>}
    </View>
  );
}
