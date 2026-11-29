import { Image } from "expo-image";
import { View } from "react-native";

import { PixelEdge } from "@/components/pixel-edge";
import { colors } from "@/constants/theme";

export const PHOTOS = {
  kathedraal: require("@/assets/images/antwerpen/kathedraal-nacht.jpg"),
  keyserlei: require("@/assets/images/antwerpen/keyserlei-nacht.jpg"),
  mas: require("@/assets/images/antwerpen/mas-gevel.jpg"),
  centraal: require("@/assets/images/antwerpen/centraal-station-binnen.jpg"),
  wapen: require("@/assets/images/antwerpen/centraal-wapen.jpg"),
  suikerrui: require("@/assets/images/antwerpen/suikerrui-kathedraal.jpg"),
} as const;

type Props = {
  photo: keyof typeof PHOTOS;
  height?: number;
  seed?: number;
  /** Background around the band; the pixel edges take this colour. */
  edge?: string;
  /** Focus point of the crop, 0-100 %. */
  focusY?: number;
};

/** Black-and-white Antwerp photo that breaks up into pixel blocks at top and bottom. */
export function PhotoBand({ photo, height = 200, seed = 1, edge = colors.neon, focusY = 50 }: Props) {
  return (
    <View style={{ height, backgroundColor: colors.black, overflow: "hidden" }}>
      <Image
        source={PHOTOS[photo]}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        contentPosition={{ top: `${focusY}%`, left: "50%" }}
        transition={200}
        accessible={false}
      />
      <PixelEdge color={edge} side="top" seed={seed} rows={2} />
      <PixelEdge color={edge} side="bottom" seed={seed + 7} rows={3} />
    </View>
  );
}
