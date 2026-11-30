import { NativeTabs } from "expo-router/unstable-native-tabs";

import { colors } from "@/constants/theme";
import { useNav } from "@/providers/navigation-provider";
import { useRide } from "@/providers/ride-provider";

/**
 * The native iOS tab bar: Kaart, Rit, Profiel, Help, Meer.
 * Hidden while navigating, so the screen is all map and directions.
 */
export default function TabsLayout() {
  const { nav } = useNav();
  const { ride } = useRide();
  return (
    <NativeTabs tintColor={colors.black} hidden={nav.phase === "active"}>
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Icon sf={{ default: "map", selected: "map.fill" }} />
        <NativeTabs.Trigger.Label>Kaart</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="ride">
        {/* Filled icon while a ride is going on, so you see it from every tab. */}
        <NativeTabs.Trigger.Icon sf={ride ? "bicycle.circle.fill" : "bicycle"} />
        <NativeTabs.Trigger.Label>Rit</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Icon sf={{ default: "person", selected: "person.fill" }} />
        <NativeTabs.Trigger.Label>Profiel</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="help">
        <NativeTabs.Trigger.Icon
          sf={{ default: "questionmark.circle", selected: "questionmark.circle.fill" }}
        />
        <NativeTabs.Trigger.Label>Help</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="more">
        <NativeTabs.Trigger.Icon sf="ellipsis" />
        <NativeTabs.Trigger.Label>Meer</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
