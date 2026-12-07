import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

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
import { FilterChips, PaginationBar } from "../components/AdminWidgets";
import {
  useAdminReports,
  useDismissReport,
  useResolveReport,
} from "../hooks/useAdmin";
import type { AdminContentReport, ReportStatus } from "../types/admin";
import { formatDateTime, formatReportTarget } from "../utils/access";

const STATUS_OPTIONS: { value: ReportStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "DISMISSED", label: "Dismissed" },
];

export function AdminReportsScreen() {
  return (
    <AdminGate>
      <AdminReportsContent />
    </AdminGate>
  );
}

function AdminReportsContent() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [status, setStatus] = useState<ReportStatus>("PENDING");
  const [page, setPage] = useState(1);
  const reports = useAdminReports({ status, page, limit: 20 });
  const resolve = useResolveReport();
  const dismiss = useDismissReport();

  const isBusy = resolve.isPending || dismiss.isPending;
  const busyId = resolve.isPending
    ? resolve.variables?.reportId
    : dismiss.isPending
      ? dismiss.variables?.reportId
      : null;
  const actionError = resolve.error ?? dismiss.error;

  const changeStatus = (next: ReportStatus) => {
    setStatus(next);
    setPage(1);
  };

  if (reports.isPending && !reports.data) {
    return (
      <Screen>
        <LoadingState label="Loading the report queue…" />
      </Screen>
    );
  }

  if (reports.isError && !reports.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load reports. Check your connection and try again."
          onRetry={() => void reports.refetch()}
        />
      </Screen>
    );
  }

  const items = reports.data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={reports.isFetching && !reports.isPending}
            onRefresh={() => void reports.refetch()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Reported content</Text>
            <Text style={styles.subtitle}>
              Resolve a report when it is valid, or dismiss it when the content
              does not break the rules. Resolving records the decision; it does
              not remove the content.
            </Text>

            <FilterChips
              options={STATUS_OPTIONS}
              selected={status}
              onSelect={changeStatus}
            />

            {actionError ? (
              <Text style={styles.error}>{actionError.message}</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <ReportCard
            report={item}
            busy={busyId === item.id}
            disabled={isBusy}
            onResolve={() => resolve.mutate({ reportId: item.id })}
            onDismiss={() => dismiss.mutate({ reportId: item.id })}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="✅"
            title={`No ${status.toLowerCase()} reports`}
            message="Reports from the app land here for review."
          />
        }
        ListFooterComponent={
          <PaginationBar
            page={page}
            totalPages={reports.data?.totalPages ?? 1}
            onPage={setPage}
          />
        }
      />
    </Screen>
  );
}

function ReportCard({
  report,
  busy,
  disabled,
  onResolve,
  onDismiss,
}: {
  report: AdminContentReport;
  busy: boolean;
  disabled: boolean;
  onResolve: () => void;
  onDismiss: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const pending = report.status === "PENDING";

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.targetPill}>
          <Ionicons name="flag-outline" size={13} color={colors.primary} />
          <Text style={styles.targetLabel}>
            {formatReportTarget(report.targetType)}
          </Text>
        </View>
        <Text style={styles.date}>{formatDateTime(report.createdAt)}</Text>
      </View>

      <Text style={styles.reason}>{report.reason.replace(/_/g, " ")}</Text>

      {report.description ? (
        <Text style={styles.description}>{report.description}</Text>
      ) : null}

      <Text style={styles.meta}>
        Reported by{" "}
        {report.reporter?.displayName ||
          report.reporter?.username ||
          "a member"}
      </Text>
      <Text style={styles.meta} numberOfLines={1}>
        Target {report.targetId}
      </Text>

      {report.status !== "PENDING" ? (
        <Text style={styles.reviewed}>
          {report.status === "RESOLVED" ? "Resolved" : "Dismissed"}
          {report.reviewer
            ? ` by ${report.reviewer.displayName || report.reviewer.username}`
            : ""}
          {report.reviewedAt ? ` · ${formatDateTime(report.reviewedAt)}` : ""}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {report.targetType === "ARTICLE" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open the reported article"
            onPress={() =>
              router.push({
                pathname: "/article/[id]",
                params: { id: report.targetId },
              })
            }
            style={({ pressed }) => [
              styles.secondaryButton,
              pressed && styles.pressed,
            ]}
          >
            <Ionicons name="open-outline" size={16} color={colors.primary} />
            <Text style={styles.secondaryLabel}>View article</Text>
          </Pressable>
        ) : null}

        {pending ? (
          <>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Dismiss this report"
              accessibilityState={{ disabled, busy }}
              disabled={disabled}
              onPress={onDismiss}
              style={({ pressed }) => [
                styles.dismissButton,
                disabled && styles.disabled,
                pressed && !disabled && styles.pressed,
              ]}
            >
              {busy && disabled ? (
                <ActivityIndicator size="small" color={colors.textMuted} />
              ) : (
                <Text style={styles.dismissLabel}>Dismiss</Text>
              )}
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Resolve this report"
              accessibilityState={{ disabled, busy }}
              disabled={disabled}
              onPress={onResolve}
              style={({ pressed }) => [
                styles.resolveButton,
                disabled && styles.disabled,
                pressed && !disabled && styles.pressed,
              ]}
            >
              {busy ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={styles.resolveLabel}>Resolve</Text>
              )}
            </Pressable>
          </>
        ) : null}
      </View>
    </View>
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
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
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
    targetPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    targetLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.primary,
    },
    date: {
      fontSize: 11,
      color: colors.textMuted,
    },
    reason: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      textTransform: "capitalize",
    },
    description: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.text,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    reviewed: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.primary,
    },
    actions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    secondaryButton: {
      minHeight: 40,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    secondaryLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    dismissButton: {
      flex: 1,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    dismissLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    resolveButton: {
      flex: 1,
      minHeight: 40,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    resolveLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
