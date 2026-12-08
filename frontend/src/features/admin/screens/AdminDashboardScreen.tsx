import { router } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  radius,
  spacing,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { AdminGate } from "../components/AdminGate";
import {
  AdminNavRow,
  AdminSectionTitle,
  AdminStatCard,
  RoleBadge,
} from "../components/AdminWidgets";
import { useAdminOverview } from "../hooks/useAdmin";
import { useAdminAccess } from "../hooks/useAdminAccess";

export function AdminDashboardScreen() {
  return (
    <AdminGate>
      <AdminDashboardContent />
    </AdminGate>
  );
}

function AdminDashboardContent() {
  const styles = useThemedStyles(createStyles);
  const access = useAdminAccess();
  const overview = useAdminOverview();
  const counts = overview.data;

  return (
    <Screen edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text style={styles.headline}>Admin console</Text>
          <Text style={styles.subtitle}>
            Review what members report and submit, manage roles, and inspect the
            audit trail. This area is separate from the member feed.
          </Text>
          {access.highestRole ? (
            <View style={styles.roleRow}>
              <Text style={styles.roleLabel}>Signed in as</Text>
              <RoleBadge role={access.highestRole} />
            </View>
          ) : null}
        </View>

        <View style={styles.statsRow}>
          <AdminStatCard
            icon="flag-outline"
            label="Pending reports"
            value={counts?.pendingReports ?? 0}
          />
          <AdminStatCard
            icon="document-text-outline"
            label="Pending stories"
            value={counts?.pendingSubmissions ?? 0}
          />
        </View>
        <View style={styles.statsRow}>
          <AdminStatCard
            icon="checkmark-done-outline"
            label="Resolved reports"
            value={counts?.resolvedReports ?? 0}
          />
          <AdminStatCard
            icon="close-circle-outline"
            label="Dismissed reports"
            value={counts?.dismissedReports ?? 0}
          />
        </View>

        {overview.isPending ? (
          <Text style={styles.loading}>Loading counts…</Text>
        ) : overview.isError ? (
          <Text style={styles.error}>
            Counts could not be loaded. Pull the queue screens to refresh.
          </Text>
        ) : null}

        <AdminSectionTitle>Moderation</AdminSectionTitle>
        <View style={styles.card}>
          <AdminNavRow
            icon="flag-outline"
            label="Reported content"
            description="Articles, posts, comments, messages, and users"
            badge={counts?.pendingReports}
            onPress={() => router.push("/admin/reports")}
          />
          <View style={styles.divider} />
          <AdminNavRow
            icon="document-text-outline"
            label="Submitted stories"
            description="Approve or reject non-community article submissions"
            badge={counts?.pendingSubmissions}
            onPress={() => router.push("/admin/submissions")}
          />
        </View>

        {access.isAdmin ? (
          <>
            <AdminSectionTitle>Administration</AdminSectionTitle>
            <View style={styles.card}>
              <AdminNavRow
                icon="people-outline"
                label="Members & roles"
                description="Look up a member and change platform roles"
                onPress={() => router.push("/admin/members")}
              />
              <View style={styles.divider} />
              <AdminNavRow
                icon="receipt-outline"
                label="Audit log"
                description="Every moderation decision and role change"
                onPress={() => router.push("/admin/audit-log")}
              />
            </View>
          </>
        ) : null}

        <Text style={styles.footnote}>
          Moderators can review reports and submissions. Admin tools require the
          admin role, and only a super admin can grant or revoke admin roles.
        </Text>
      </ScrollView>
    </Screen>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.lg,
      gap: spacing.sm,
    },
    header: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    headline: {
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
    },
    roleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    roleLabel: {
      fontSize: 12,
      color: colors.textMuted,
    },
    statsRow: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    card: {
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    divider: {
      height: 1,
      backgroundColor: colors.border,
    },
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    loading: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    footnote: {
      marginTop: spacing.md,
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
    },
  });
