import { useState } from "react";
import { FlatList, RefreshControl, StyleSheet, Text, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { AdminGate } from "../components/AdminGate";
import { PaginationBar } from "../components/AdminWidgets";
import { useAdminLogs } from "../hooks/useAdmin";
import { formatAdminAction, formatDateTime } from "../utils/access";

export function AdminAuditLogScreen() {
  return (
    <AdminGate minimumRole="ADMIN">
      <AdminAuditLogContent />
    </AdminGate>
  );
}

function metadataSummary(metadata: unknown): string {
  if (metadata === null || metadata === undefined) {
    return "";
  }

  try {
    const value =
      typeof metadata === "string" ? metadata : JSON.stringify(metadata);
    return value.length > 180 ? `${value.slice(0, 177)}…` : value;
  } catch {
    return "";
  }
}

function AdminAuditLogContent() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [page, setPage] = useState(1);
  const logs = useAdminLogs({ page, limit: 20 });

  if (logs.isPending && !logs.data) {
    return (
      <Screen>
        <LoadingState label="Loading the audit log…" />
      </Screen>
    );
  }

  if (logs.isError && !logs.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load the audit log. Check your connection and try again."
          onRetry={() => void logs.refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <FlatList
        data={logs.data?.items ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={logs.isFetching && !logs.isPending}
            onRefresh={() => void logs.refetch()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Audit log</Text>
            <Text style={styles.subtitle}>
              Every moderation decision and platform-role change, newest first.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const metadata = metadataSummary(item.metadata);

          return (
            <View style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={styles.action}>
                  {formatAdminAction(item.action)}
                </Text>
                <Text style={styles.date}>
                  {formatDateTime(item.createdAt)}
                </Text>
              </View>

              <Text style={styles.meta}>
                By {item.admin?.displayName || item.admin?.username || "system"}
              </Text>

              {item.targetType ? (
                <Text style={styles.meta} numberOfLines={1}>
                  {item.targetType} · {item.targetId ?? "unknown target"}
                </Text>
              ) : null}

              {metadata ? (
                <Text style={styles.metadata}>{metadata}</Text>
              ) : null}
            </View>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="🧾"
            title="No audit entries yet"
            message="Moderation decisions and role changes are recorded here."
          />
        }
        ListFooterComponent={
          <PaginationBar
            page={page}
            totalPages={logs.data?.totalPages ?? 1}
            onPage={setPage}
          />
        }
      />
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.xxl,
      gap: spacing.sm,
    },
    header: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    headline: {
      fontSize: 24,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    card: {
      gap: spacing.xs,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    cardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    action: {
      flex: 1,
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    date: {
      fontSize: 11,
      color: colors.textMuted,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    metadata: {
      marginTop: spacing.xs,
      fontSize: 11,
      lineHeight: 16,
      color: colors.textMuted,
      backgroundColor: colors.background,
      borderRadius: radius.sm,
      padding: spacing.sm,
    },
  });
