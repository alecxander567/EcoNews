import Ionicons from "@expo/vector-icons/Ionicons";
import * as WebBrowser from "expo-web-browser";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { HttpError } from "../../../lib/api/client";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useArticleAction } from "../hooks/useArticleAction";

interface ArticleActionSectionProps {
  articleId: string;
}

function actionErrorMessage(error: Error | null): string {
  if (error instanceof HttpError) {
    return error.message;
  }
  return "We could not load the summary for this story. Please try again.";
}

export function ArticleActionSection({ articleId }: ArticleActionSectionProps) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { data, isPending, isError, error, refetch } =
    useArticleAction(articleId);

  return (
    <View style={styles.section}>
      <View style={styles.headingRow}>
        <Ionicons
          name="information-circle-outline"
          size={18}
          color={colors.primary}
        />
        <Text style={styles.heading}>About this article</Text>
      </View>

      {isPending ? (
        <ActivityIndicator color={colors.primary} />
      ) : isError ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{actionErrorMessage(error)}</Text>
          <Pressable
            onPress={() => void refetch()}
            accessibilityRole="button"
            accessibilityLabel="Try loading this section again"
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      ) : data?.text ? (
        <>
          <Text style={styles.body}>{data.text}</Text>

          {data.sources.length > 0 ? (
            <View style={styles.sources}>
              <Text style={styles.sourcesLabel}>Sources</Text>
              {data.sources.map((source) => (
                <Pressable
                  key={source.url}
                  onPress={() => void WebBrowser.openBrowserAsync(source.url)}
                  accessibilityRole="link"
                  accessibilityLabel={`Open source: ${source.title}`}
                  style={({ pressed }) => [
                    styles.sourceRow,
                    pressed && styles.pressed,
                  ]}
                >
                  <Ionicons
                    name="open-outline"
                    size={14}
                    color={colors.primary}
                  />
                  <Text style={styles.sourceLink} numberOfLines={1}>
                    {source.title}
                  </Text>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    section: {
      marginTop: spacing.lg,
      padding: spacing.md,
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    headingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    heading: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.text,
    },
    body: {
      fontSize: 14,
      lineHeight: 22,
      color: colors.text,
    },
    sources: {
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    sourcesLabel: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 0.8,
      color: colors.textMuted,
    },
    sourceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      minHeight: 32,
    },
    sourceLink: {
      flex: 1,
      fontSize: 12,
      color: colors.primary,
    },
    errorRow: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: spacing.sm,
    },
    errorText: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    retryLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    pressed: {
      opacity: 0.7,
    },
  });
