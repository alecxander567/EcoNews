import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { ErrorState, LoadingState } from "../../../components/ui/StateViews";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { HttpError } from "../../../lib/api/client";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { ReportAction } from "../../reports/components/ReportAction";
import { useReportTarget } from "../../reports/hooks/useReportTarget";
import { ArticleActionSection } from "../components/ArticleActionSection";
import { ArticleComments } from "../components/ArticleComments";
import { ArticleReactions } from "../components/ArticleReactions";
import { useArticleVote } from "../hooks/useArticleVote";
import { useToggleBookmark } from "../hooks/useBookmarks";
import { singleArticleErrorMessage, useArticle } from "../hooks/useArticle";
import {
  useComments,
  useCreateComment,
  useDeleteComment,
} from "../hooks/useComments";
import { formatDate, splitParagraphs } from "../utils/format";

function interactionErrorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }
  return error instanceof HttpError
    ? error.message
    : "Something went wrong. Please try again.";
}

export function ArticleScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const articleId = Array.isArray(id) ? id[0] : id;
  const { data: currentUser } = useCurrentUser();
  const {
    data: article,
    isPending,
    isError,
    error,
    refetch,
  } = useArticle(articleId);

  const vote = useArticleVote(articleId);
  const toggleBookmark = useToggleBookmark();
  const comments = useComments(articleId);
  const createComment = useCreateComment(articleId);
  const deleteComment = useDeleteComment(articleId);
  const report = useReportTarget("ARTICLE", articleId ?? "");

  if (isPending) {
    return (
      <Screen>
        <LoadingState label="Opening story…" />
      </Screen>
    );
  }

  if (isError || !article) {
    return (
      <Screen>
        <ErrorState
          message={singleArticleErrorMessage(error) || "Article not found."}
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }

  const category = article.categories[0]?.name ?? "News";
  const body = article.excerpt ?? article.summary ?? "";
  const source = article.publisherName ?? article.source?.name ?? "EcoNews";
  const meta = [
    formatDate(article.publishedAt),
    `${article.readMinutes} min read`,
  ]
    .filter(Boolean)
    .join(" · ");
  const bookmarked = article.viewer?.bookmarked ?? false;
  const commentError = interactionErrorMessage(
    createComment.error ?? deleteComment.error,
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          {article.imageUrl ? (
            <Image
              source={{ uri: article.imageUrl }}
              style={styles.heroImage}
              resizeMode="cover"
            />
          ) : (
            <Ionicons name="leaf" size={42} color={colors.primary} />
          )}
        </View>

        <View style={styles.kickerRow}>
          <Text style={styles.kicker}>{category.toUpperCase()}</Text>
        </View>

        <Text style={styles.title}>{article.title}</Text>
        {article.summary ? (
          <Text style={styles.summary}>{article.summary}</Text>
        ) : null}
        <Text style={styles.meta}>
          By {source}
          {meta ? ` · ${meta}` : ""}
        </Text>

        <ArticleReactions
          stats={article.stats}
          viewerVote={article.viewer?.vote ?? null}
          bookmarked={bookmarked}
          isVoting={vote.isPending}
          isBookmarking={toggleBookmark.isPending}
          onVote={(nextVote) => vote.mutate(nextVote)}
          onRemoveVote={() => vote.mutate(null)}
          onToggleBookmark={() =>
            toggleBookmark.mutate({
              articleId: article.id,
              bookmarked: !bookmarked,
            })
          }
        />

        {vote.isError || toggleBookmark.isError ? (
          <Text style={styles.inlineError}>
            {interactionErrorMessage(vote.error ?? toggleBookmark.error)}
          </Text>
        ) : null}

        {body ? (
          <>
            <View style={styles.divider} />

            {splitParagraphs(body).map((paragraph, index) => (
              <Text key={index} style={styles.paragraph}>
                {paragraph}
              </Text>
            ))}
          </>
        ) : null}

        <ArticleActionSection articleId={article.id} />

        <Pressable
          onPress={() => void WebBrowser.openBrowserAsync(article.canonicalUrl)}
          accessibilityRole="link"
          accessibilityLabel="Read the full story on the publisher site"
          style={({ pressed }) => [
            styles.linkButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.linkLabel}>Read full story</Text>
          <Ionicons name="open-outline" size={18} color={colors.primary} />
        </Pressable>

        <View style={styles.reportRow}>
          <ReportAction
            busy={report.isPending}
            submitted={report.isSuccess}
            errorMessage={
              report.error ? interactionErrorMessage(report.error) : null
            }
            onSubmit={(reason, description) =>
              report.mutate({ reason, description })
            }
          />
        </View>

        <ArticleComments
          comments={comments.comments}
          total={comments.total}
          page={comments.currentPage}
          totalPages={comments.totalPages}
          currentUserId={currentUser?.id ?? null}
          isPending={comments.isPending}
          isFetching={comments.isFetchingNextPage}
          isError={comments.isError}
          errorMessage={interactionErrorMessage(comments.error)}
          submitError={commentError}
          isSubmitting={createComment.isPending}
          deletingId={
            deleteComment.isPending ? (deleteComment.variables ?? null) : null
          }
          onRetry={() => void comments.refetch()}
          onLoadMore={() => void comments.fetchNextPage()}
          onSubmit={(content) =>
            createComment.mutateAsync({ content }).then(() => undefined)
          }
          onDelete={(commentId) => deleteComment.mutate(commentId)}
        />
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
    },
    hero: {
      height: 180,
      borderRadius: radius.lg,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
      marginBottom: spacing.lg,
    },
    heroImage: {
      width: "100%",
      height: "100%",
    },
    kickerRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    kicker: {
      fontSize: 11,
      fontWeight: "800",
      letterSpacing: 1,
      color: colors.primary,
    },
    title: {
      fontSize: 26,
      fontWeight: "800",
      lineHeight: 33,
      color: colors.text,
      marginTop: spacing.sm,
    },
    summary: {
      fontSize: 16,
      lineHeight: 24,
      color: colors.textMuted,
      marginTop: spacing.md,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
      marginTop: spacing.md,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
      marginVertical: spacing.lg,
    },
    paragraph: {
      fontSize: 15,
      lineHeight: 24,
      color: colors.text,
      marginBottom: spacing.md,
    },
    linkButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      marginTop: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      minHeight: 48,
    },
    linkLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.primary,
    },
    reportRow: {
      marginTop: spacing.md,
    },
    inlineError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
      marginTop: spacing.sm,
    },
    pressed: {
      opacity: 0.7,
    },
  });
