import { useEffect, useState } from "react";
import { Linking, Platform, Pressable, ScrollView, Settings, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import type { Fonts } from "./checks";
import { loadFonts } from "./loadFonts";
import { Animations, Deformations, FontsScreen, Letters, Shapes } from "./screens";
import { Audit } from "./Audit";
import { Limits } from "./Limits";
import { breakOnPurpose } from "./nativeDrawing";
import { Speed } from "./Speed";
import { BLUE, INK, Note } from "./ui";

const TABS = { formes: "Formes", ondes: "Ondes", lettres: "Lettres", mouvement: "Mouvement", polices: "Polices", vitesse: "Vitesse", limites: "Limites", audit: "Audit" } as const;
type Tab = keyof typeof TABS;
const isTab = (name: unknown): name is Tab => typeof name === "string" && name in TABS;

/** Page demandée au lancement. L'essai automatique s'en sert : lien sinusdemo://lettres (ou secours, pour provoquer un échec du nouvel affichage), ou réglage « ecran » sur iOS. */
async function requested(): Promise<Tab | "secours" | null> {
  if (Platform.OS === "web") return null;
  const name = Platform.OS === "ios" ? Settings.get("ecran") : (await Linking.getInitialURL())?.split("://")[1];
  return isTab(name) || name === "secours" ? name : null;
}

export default function App() {
  const [ready, setReady] = useState<{ fonts: Fonts; auto: boolean; rescue: boolean } | null>(null);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("formes");
  const [results, setResults] = useState<string[]>([]);
  useEffect(() => {
    // Lu dans le journal par l'essai automatique sur simulateur.
    if (ready) console.log(`SINUS_PAGE ${tab}`);
  }, [ready, tab]);
  useEffect(() => {
    Promise.all([loadFonts(), requested()]).then(
      ([fonts, name]) => {
        const rescue = name === "secours";
        if (rescue) breakOnPurpose();
        if (name) setTab(rescue ? "vitesse" : name);
        setReady({ fonts, auto: name === "vitesse", rescue });
      },
      (e: unknown) => {
        console.log(`SINUS_ERREUR ${e}`);
        setError(String(e));
      },
    );
  }, []);
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SafeAreaView style={{ flex: 1, backgroundColor: "#eef1f3" }}>
        <View accessibilityRole="tablist" style={{ flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 8 }}>
          {(Object.keys(TABS) as Tab[]).map((name) => (
            <Pressable key={name} accessibilityRole="tab" accessibilityState={{ selected: name === tab }} onPress={() => setTab(name)} style={{ width: "33.33%", minHeight: 44, alignItems: "center", justifyContent: "center", borderBottomWidth: 3, borderColor: name === tab ? BLUE : "transparent" }}>
              <Text style={{ fontSize: 16, color: name === tab ? BLUE : INK, fontWeight: name === tab ? "700" : "400" }}>{TABS[name]}</Text>
            </Pressable>
          ))}
        </View>
        <ScrollView key={tab} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 14, width: "100%", maxWidth: 640, alignSelf: "center" }}>
          {error ? <Note>{`Les polices n’ont pas pu être lues : ${error}`}</Note>
            : !ready ? <Note>Chargement…</Note>
            : tab === "formes" ? <Shapes />
            : tab === "ondes" ? <Deformations />
            : tab === "lettres" ? <Letters fonts={ready.fonts} />
            : tab === "mouvement" ? <Animations />
            : tab === "polices" ? <FontsScreen fonts={ready.fonts} />
            : tab === "limites" ? <Limits fonts={ready.fonts} />
            : tab === "audit" ? <Audit fonts={ready.fonts} />
            : <Speed fonts={ready.fonts} auto={ready.auto} rescue={ready.rescue} results={results} onResults={setResults} />}
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
