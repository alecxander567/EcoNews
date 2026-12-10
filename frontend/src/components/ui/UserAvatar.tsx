import { Image, StyleSheet, Text, View } from "react-native";

import { useThemedStyles, type ThemeColors } from "../../theme";

interface UserAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: number;
}

/**
 * Round identity mark for a member. Shows the profile photo when one exists,
 * otherwise the first letter of the name on a themed background.
 */
export function UserAvatar({ name, avatarUrl, size = 40 }: UserAvatarProps) {
  const styles = useThemedStyles(createStyles);
  const label = name.trim() || "EcoNews member";
  const letter = label.charAt(0).toUpperCase() || "E";

  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      {avatarUrl ? (
        <Image
          source={{ uri: avatarUrl }}
          style={styles.image}
          accessibilityLabel={`${label} profile photo`}
        />
      ) : (
        <Text style={[styles.letter, { fontSize: Math.round(size * 0.42) }]}>
          {letter}
        </Text>
      )}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    avatar: {
      overflow: "hidden",
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    image: {
      width: "100%",
      height: "100%",
    },
    letter: {
      fontWeight: "800",
      color: colors.primary,
    },
  });
