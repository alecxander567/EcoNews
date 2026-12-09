import { Image, StyleSheet, Text, View } from "react-native";

import { useThemedStyles, type ThemeColors } from "../../../theme";

/**
 * Small round identity mark for a post or comment author. Shows the profile
 * photo, or the first letter of the name when no photo exists.
 */
export function CommunityAuthorAvatar({
  name,
  avatarUrl,
  size = 36,
}: {
  name: string;
  avatarUrl: string | null;
  size?: number;
}) {
  const styles = useThemedStyles(createStyles);
  const letter = name.trim().charAt(0).toUpperCase() || "E";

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
          accessibilityLabel={`${name} profile photo`}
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
