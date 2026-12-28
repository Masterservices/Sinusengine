import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { layerLines, polylinesToPathData } from "@masterservices/sinusengine/shape";
import type { Layer } from "@masterservices/sinusengine/shape";

export const INK = "#22252b";
export const RED = "#c8372d";
export const BLUE = "#1f6f78";
const LINE = "#d5d9de";

/** Dessine des calques Sinus avec react-native-svg. `box` : x, y, largeur, hauteur. */
export function Drawing({ layers, box, label, tolerance = 0.2 }: { layers: readonly Layer[]; box: readonly number[]; label: string; tolerance?: number }) {
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label} style={[styles.drawing, { aspectRatio: box[2]! / box[3]! }]}>
      <Svg width="100%" height="100%" viewBox={box.join(" ")}>
        {layers.map((layer, i) => (
          <Path
            key={i}
            d={polylinesToPathData(layerLines(layer, { tolerance }), (n) => layer.shape.contours[n]!.closed)}
            fill={layer.fill ?? "none"}
            stroke={layer.stroke?.color ?? "none"}
            strokeWidth={layer.stroke?.width ?? 0}
            opacity={layer.opacity ?? 1}
          />
        ))}
      </Svg>
    </View>
  );
}

/** Secondes écoulées, mises à jour à chaque image tant que `running` est vrai. */
export function useTime(running: boolean): number {
  const [time, setTime] = useState(0);
  const total = useRef(0);
  useEffect(() => {
    if (!running) return;
    let last: number | null = null;
    let frame = requestAnimationFrame(function step(now) {
      // Un retour d'arrière-plan ne doit pas faire sauter l'animation.
      if (last !== null) total.current += Math.min(0.1, (now - last) / 1000);
      last = now;
      setTime(total.current);
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return time;
}

export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly T[]; value: T; onChange: (value: T) => void }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row} accessibilityRole="radiogroup">
        {options.map((o) => (
          <Pressable key={o} onPress={() => onChange(o)} accessibilityRole="radio" accessibilityState={{ checked: o === value }} style={[styles.chip, o === value && styles.chipOn]}>
            <Text style={[styles.chipText, o === value && styles.chipTextOn]}>{o}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <Pressable onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }} style={[styles.chip, styles.alone, value && styles.chipOn]}>
      <Text style={[styles.chipText, value && styles.chipTextOn]}>{`${label} : ${value ? "oui" : "non"}`}</Text>
    </Pressable>
  );
}

export function Button({ label, onPress, disabled = false }: { label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" style={[styles.chip, styles.alone, styles.chipOn, disabled && { opacity: 0.5 }]}>
      <Text style={[styles.chipText, styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

export function Slider({ label, value, min, max, step, format = String, onChange }: { label: string; value: number; min: number; max: number; step: number; format?: (v: number) => string; onChange: (value: number) => void }) {
  const [width, setWidth] = useState(1);
  const set = (v: number) => onChange(Number(Math.min(max, Math.max(min, min + Math.round((v - min) / step) * step)).toFixed(6)));
  const place = (x: number) => set(min + (x / width) * (max - min));
  const part = (value - min) / (max - min);
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{`${label} : ${format(value)}`}</Text>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: format(value) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={(e) => set(value + (e.nativeEvent.actionName === "increment" ? step : -step))}
        onLayout={(e) => setWidth(Math.max(1, e.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={(e) => place(e.nativeEvent.locationX)}
        onResponderMove={(e) => place(e.nativeEvent.locationX)}
        style={styles.slider}
      >
        {/* Sans pointerEvents, locationX serait mesuré depuis le bouton. */}
        <View pointerEvents="none" style={styles.track} />
        <View pointerEvents="none" style={[styles.track, styles.trackOn, { width: part * width }]} />
        <View pointerEvents="none" style={[styles.thumb, { left: part * (width - 24) }]} />
      </View>
    </View>
  );
}

export const Note = ({ children }: { children: ReactNode }) => <Text style={styles.note}>{children}</Text>;
export const Title = ({ children }: { children: ReactNode }) => <Text accessibilityRole="header" style={styles.title}>{children}</Text>;

const styles = StyleSheet.create({
  drawing: { width: "100%", backgroundColor: "#fff", borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: LINE },
  group: { gap: 6 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: { fontSize: 15, color: INK, fontWeight: "600", fontVariant: ["tabular-nums"] },
  chip: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, borderRadius: 22, borderWidth: 1, borderColor: "#8a929c", backgroundColor: "#fff" },
  alone: { alignSelf: "flex-start" },
  chipOn: { backgroundColor: BLUE, borderColor: BLUE },
  chipText: { fontSize: 15, color: INK },
  chipTextOn: { color: "#fff", fontWeight: "600" },
  slider: { height: 44, justifyContent: "center" },
  track: { position: "absolute", left: 0, right: 0, height: 6, borderRadius: 3, backgroundColor: "#c4cad1" },
  trackOn: { right: undefined, backgroundColor: BLUE },
  thumb: { position: "absolute", width: 24, height: 24, borderRadius: 12, backgroundColor: BLUE },
  note: { fontSize: 15, lineHeight: 22, color: "#4a515b" },
  title: { fontSize: 22, fontWeight: "700", color: INK },
});
