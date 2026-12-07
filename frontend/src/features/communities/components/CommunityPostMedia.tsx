import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, Linking, Pressable, StyleSheet, Text } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";

interface CommunityPostMediaProps {
  imageUrl: string | null;
  sourceUrl: string | null;
  imageHeight?: number;
}

/**
 * Presentational preview image and external source link shared across
 * community post cards, detail view, and the moderator approval queue.
 */
export function CommunityPostMedia({
  imageUrl,
  sourceUrl,
  imageHeight = 160,
}: CommunityPostMediaProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (!imageUrl && !sourceUrl) {
    return null;
  }

  return (
    <>
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={[styles.image, { height: imageHeight }]}
          resizeMode="cover"
          accessibilityLabel="Post preview image"
        />
      ) : null}

      {sourceUrl ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={`Open the source link: ${sourceUrl}`}
          onPress={() => void Linking.openURL(sourceUrl)}
          style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
        >
          <Ionicons name="link-outline" size={16} color={colors.primary} />
          <Text style={styles.sourceText} numberOfLines={1}>
            {sourceUrl}
          </Text>
        </Pressable>
      ) : null}
    </>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    image: {
      width: "100%",
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    sourceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      alignSelf: "flex-start",
      maxWidth: "100%",
    },
    sourceText: {
      flexShrink: 1,
      fontSize: 13,
      fontWeight: "600",
      color: colors.primary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
