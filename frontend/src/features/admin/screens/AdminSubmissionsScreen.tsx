import Ionicons from "@expo/vector-icons/Ionicons";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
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
  useAdminSubmissions,
  useApproveSubmission,
  useRejectSubmission,
} from "../hooks/useAdmin";
import type { AdminArticleSubmission } from "../types/admin";
import { formatDateTime } from "../utils/access";

type SubmissionStatus = "PENDING" | "APPROVED" | "REJECTED";

const STATUS_OPTIONS: { value: SubmissionStatus; label: string }[] = [
  { value: "PENDING", label: "Pending" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
];

export function AdminSubmissionsScreen() {
  return (
    <AdminGate>
      <AdminSubmissionsContent />
    </AdminGate>
  );
}

function AdminSubmissionsContent() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [status, setStatus] = useState<SubmissionStatus>("PENDING");
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<AdminArticleSubmission | null>(
    null,
  );
  const [reason, setReason] = useState("");

  const submissions = useAdminSubmissions({ status, page, limit: 20 });
  const approve = useApproveSubmission();
  const reject = useRejectSubmission();

  const isBusy = approve.isPending || reject.isPending;
  const busyId = approve.isPending
    ? approve.variables?.submissionId
    : reject.isPending
      ? reject.variables?.submissionId
      : null;
  const actionError = approve.error ?? reject.error;

  const changeStatus = (next: SubmissionStatus) => {
    setStatus(next);
    setPage(1);
  };

  const confirmApprove = (submission: AdminArticleSubmission) => {
    Alert.alert(
      "Publish this story?",
      `"${submission.proposedTitle ?? "Untitled submission"}" will be published with the author's title, description, and image.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Publish",
          onPress: () =>
            approve.mutate({ submissionId: submission.id, input: {} }),
        },
      ],
    );
  };

  const openReject = (submission: AdminArticleSubmission) => {
    reject.reset();
    setRejecting(submission);
    setReason("");
  };

  const closeReject = () => {
    if (isBusy) {
      return;
    }
    setRejecting(null);
  };

  const submitReject = () => {
    if (!rejecting) {
      return;
    }

    const trimmedReason = reason.trim();

    reject.mutate(
      {
        submissionId: rejecting.id,
        ...(trimmedReason ? { reason: trimmedReason } : {}),
      },
      { onSuccess: () => setRejecting(null) },
    );
  };

  if (submissions.isPending && !submissions.data) {
    return (
      <Screen>
        <LoadingState label="Loading submitted stories…" />
      </Screen>
    );
  }

  if (submissions.isError && !submissions.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load submissions. Check your connection and try again."
          onRetry={() => void submissions.refetch()}
        />
      </Screen>
    );
  }

  const items = submissions.data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={submissions.isFetching && !submissions.isPending}
            onRefresh={() => void submissions.refetch()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Submitted stories</Text>
            <Text style={styles.subtitle}>
              Stories members submit outside communities. The author provides
              the title, description, and preview image; approving publishes
              them as-is, and rejecting keeps the submission with an optional
              reason.
            </Text>

            <FilterChips
              options={STATUS_OPTIONS}
              selected={status}
              onSelect={changeStatus}
            />

            {actionError && rejecting === null ? (
              <Text style={styles.error}>{actionError.message}</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <SubmissionCard
            submission={item}
            busy={busyId === item.id}
            disabled={isBusy}
            onApprove={() => confirmApprove(item)}
            onReject={() => openReject(item)}
          />
        )}
        ListEmptyComponent={
          <EmptyState
            icon="🗂️"
            title={`No ${status.toLowerCase()} submissions`}
            message="New story submissions from members appear here for review."
          />
        }
        ListFooterComponent={
          <PaginationBar
            page={page}
            totalPages={submissions.data?.totalPages ?? 1}
            onPage={setPage}
          />
        }
      />

      <Modal
        visible={rejecting !== null}
        transparent
        animationType="fade"
        onRequestClose={closeReject}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>Reject story</Text>
              {rejecting ? (
                <Text style={styles.modalSource} numberOfLines={1}>
                  {rejecting.sourceUrl}
                </Text>
              ) : null}

              <Text style={styles.fieldLabel}>Reason (optional)</Text>
              <TextInput
                value={reason}
                onChangeText={setReason}
                placeholder="Why is this story not being published?"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="Rejection reason"
                multiline
                maxLength={500}
                style={[styles.input, styles.multiline]}
              />

              {actionError ? (
                <Text style={styles.error}>{actionError.message}</Text>
              ) : null}

              <View style={styles.modalActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Cancel rejection"
                  disabled={isBusy}
                  onPress={closeReject}
                  style={({ pressed }) => [
                    styles.modalCancel,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.modalCancelLabel}>Cancel</Text>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Confirm rejection"
                  accessibilityState={{ busy: isBusy, disabled: isBusy }}
                  disabled={isBusy}
                  onPress={submitReject}
                  style={({ pressed }) => [
                    styles.modalReject,
                    isBusy && styles.disabled,
                    pressed && !isBusy && styles.pressed,
                  ]}
                >
                  {isBusy ? (
                    <ActivityIndicator size="small" color={colors.onDanger} />
                  ) : (
                    <Text style={styles.modalConfirmLabel}>Reject story</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function SubmissionCard({
  submission,
  busy,
  disabled,
  onApprove,
  onReject,
}: {
  submission: AdminArticleSubmission;
  busy: boolean;
  disabled: boolean;
  onApprove: () => void;
  onReject: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const pending = submission.status === "PENDING";

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {submission.proposedTitle || "Untitled submission"}
        </Text>
        <Text style={styles.date}>{formatDateTime(submission.createdAt)}</Text>
      </View>

      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open submitted link ${submission.sourceUrl}`}
        onPress={() => void Linking.openURL(submission.sourceUrl)}
        style={({ pressed }) => [styles.sourceRow, pressed && styles.pressed]}
      >
        <Ionicons name="link-outline" size={15} color={colors.primary} />
        <Text style={styles.sourceText} numberOfLines={1}>
          {submission.sourceUrl}
        </Text>
      </Pressable>

      {submission.proposedImageUrl ? (
        <Image
          source={{ uri: submission.proposedImageUrl }}
          style={styles.submissionImage}
          resizeMode="cover"
          accessibilityLabel="Submitted story image"
        />
      ) : null}

      {submission.proposedSummary ? (
        <Text style={styles.summary}>{submission.proposedSummary}</Text>
      ) : null}

      <Text style={styles.meta}>
        From{" "}
        {submission.submitter?.displayName ||
          submission.submitter?.username ||
          "a member"}{" "}
        · {submission.status.toLowerCase()}
        {submission.proposedCategorySlug
          ? ` · ${submission.proposedCategorySlug}`
          : ""}
      </Text>

      {submission.reviewReason ? (
        <Text style={styles.reviewReason}>
          Reason: {submission.reviewReason}
        </Text>
      ) : null}

      {pending ? (
        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Reject this submission"
            accessibilityState={{ disabled, busy }}
            disabled={disabled}
            onPress={onReject}
            style={({ pressed }) => [
              styles.rejectButton,
              disabled && styles.disabled,
              pressed && !disabled && styles.pressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.danger} />
            ) : (
              <Text style={styles.rejectLabel}>Reject</Text>
            )}
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Approve this submission"
            accessibilityState={{ disabled, busy }}
            disabled={disabled}
            onPress={onApprove}
            style={({ pressed }) => [
              styles.approveButton,
              disabled && styles.disabled,
              pressed && !disabled && styles.pressed,
            ]}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.onPrimary} />
            ) : (
              <Text style={styles.approveLabel}>Approve</Text>
            )}
          </Pressable>
        </View>
      ) : null}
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
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    cardTitle: {
      flex: 1,
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    date: {
      fontSize: 11,
      color: colors.textMuted,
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
    submissionImage: {
      width: "100%",
      height: 150,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    summary: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.text,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    reviewReason: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.danger,
    },
    actions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    rejectButton: {
      flex: 1,
      minHeight: 42,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.danger,
    },
    rejectLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.danger,
    },
    approveButton: {
      flex: 1,
      minHeight: 42,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    approveLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    modalBackdrop: {
      flex: 1,
      backgroundColor: colors.overlay,
      alignItems: "center",
      justifyContent: "center",
      padding: spacing.lg,
    },
    modalCard: {
      width: "100%",
      maxWidth: 460,
      maxHeight: "85%",
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
    },
    modalContent: {
      padding: spacing.lg,
      gap: spacing.sm,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    modalSource: {
      fontSize: 12,
      color: colors.textMuted,
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
      marginTop: spacing.xs,
    },
    input: {
      minHeight: 44,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.md,
      backgroundColor: colors.background,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      fontSize: 14,
      color: colors.text,
    },
    multiline: {
      minHeight: 84,
      textAlignVertical: "top",
    },
    modalActions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    modalCancel: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    modalCancelLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    modalReject: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.danger,
    },
    modalConfirmLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onDanger,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
