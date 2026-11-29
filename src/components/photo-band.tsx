import { Image } from "expo-image";
import { View, type ViewStyle } from "react-native";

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
  height: number;
  /** Colour of the page behind the photo; the pixel edge takes this colour. */
  edge?: string;
  /** Which sides break up into pixel blocks. */
  sides?: ("top" | "bottom")[];
  seed?: number;
  focusY?: number;
  style?: ViewStyle;
};

/** Black-and-white Antwerp photo that dissolves into pixel blocks. */
export function PhotoBand({
  photo,
  height,
  edge = colors.white,
  sides = ["bottom"],
  seed = 1,
  focusY = 50,
  style,
}: Props) {
  return (
    <View style={[{ height, backgroundColor: colors.black, overflow: "hidden" }, style]}>
      <Image
        source={PHOTOS[photo]}
        style={{ width: "100%", height: "100%" }}
        contentFit="cover"
        contentPosition={{ top: `${focusY}%`, left: "50%" }}
        transition={250}
        accessible={false}
      />
      {sides.includes("top") ? <PixelEdge color={edge} side="top" seed={seed} rows={2} /> : null}
      {sides.includes("bottom") ? (
        <PixelEdge color={edge} side="bottom" seed={seed + 7} rows={3} />
      ) : null}
    </View>
  );
}
