import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Frame } from "./methods";

export function Picture({ frames, label }: { frames: readonly Frame[]; label: string }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={{ width: "100%", aspectRatio: 800 / 450, backgroundColor: "#fff", borderRadius: 12, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox="0 0 800 450">{frames.map((p, i) => <Path key={i} d={p.d} fill={p.fill} />)}</Svg>
    </View>
  );
}
