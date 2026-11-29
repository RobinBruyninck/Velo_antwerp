import type { SFSymbol } from "expo-symbols";
import { SymbolView } from "expo-symbols";
import { Tabs } from "expo-router";
import type { ColorValue } from "react-native";

import { colors, fonts } from "@/constants/theme";

function icon(name: SFSymbol) {
  function TabIcon({ color }: { color: ColorValue }) {
    return <SymbolView name={name} tintColor={color} size={24} />;
  }
  return TabIcon;
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.black,
        tabBarInactiveTintColor: colors.muted,
        tabBarActiveBackgroundColor: colors.neon,
        tabBarStyle: {
          backgroundColor: colors.neon,
          borderTopColor: colors.black,
          borderTopWidth: 2,
        },
        tabBarLabelStyle: { fontFamily: fonts.bold, fontSize: 12 },
        sceneStyle: { backgroundColor: colors.neon },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Kaart", tabBarIcon: icon("map") }} />
      <Tabs.Screen name="nearby" options={{ title: "Dichtbij", tabBarIcon: icon("list.bullet") }} />
      <Tabs.Screen
        name="favourites"
        options={{ title: "Favorieten", tabBarIcon: icon("star") }}
      />
      <Tabs.Screen name="profile" options={{ title: "Profiel", tabBarIcon: icon("person") }} />
    </Tabs>
  );
}
