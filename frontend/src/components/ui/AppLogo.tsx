import { Image, type ImageStyle, type StyleProp } from "react-native";

interface AppLogoProps {
  size?: number;
  style?: StyleProp<ImageStyle>;
}

const logoSource = require("../../../assets/logo.png");

/**
 * Brand mark used across the app. The source SVG lives at
 * `frontend/econews-icon.svg`; `frontend/assets/logo.png` is its rasterized
 * version for React Native.
 */
export function AppLogo({ size = 72, style }: AppLogoProps) {
  return (
    <Image
      accessibilityRole="image"
      accessibilityLabel="EcoNews logo"
      resizeMode="contain"
      source={logoSource}
      style={[
        {
          width: size,
          height: size,
          borderRadius: size * 0.24,
        },
        style,
      ]}
    />
  );
}
