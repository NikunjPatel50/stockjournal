import { Image, ImageStyle, StyleProp } from "react-native";

/** Chalk bull is white-on-dark. Always use that asset so it stays visible in light mode. */
const SOURCE = require("@/assets/bull-dark.png");

export function BrandBullLogo({
  style,
}: {
  style?: StyleProp<ImageStyle>;
}) {
  return (
    <Image
      source={SOURCE}
      style={style}
      resizeMode="contain"
      accessibilityLabel="SwingTradingLog bull mark"
    />
  );
}
