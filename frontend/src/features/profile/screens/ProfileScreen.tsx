import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import type { ComponentProps } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { useSignOut } from "../../auth/hooks/useSignOut";
import { authErrorMessage } from "../../auth/utils/errors";
import type { AccountStatus, AuthUserSettings } from "../../auth/types/auth";
import { useBookmarks } from "../../news/hooks/useBookmarks";
import { useUnreadNotificationCount } from "../../notifications/hooks/useNotifications";
import { colors, radius, spacing } from "../../../theme";

const accountStatusLabels: Record<AccountStatus, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  DEACTIVATED: "Deactivated",
};

const themeLabels: Record<AuthUserSettings["theme"], string> = {
  LIGHT: "Light",
  DARK: "Dark",
  SYSTEM: "Match device",
};

function formatMemberSince(createdAt: string | undefined): string {
  if (!createdAt) {
    return "—";
  }

  const date = new Date(createdAt);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  });
}

export function ProfileScreen() {
  const { data: bookmarks } = useBookmarks({ limit: 1 });
  const bookmarkCount = bookmarks?.total ?? 0;
  const unreadNotifications = useUnreadNotificationCount();
  const unreadCount = unreadNotifications.data?.count ?? 0;
  const { signOut, isSigningOut } = useSignOut();
  const { data: user, error, isError, isLoading, refetch } = useCurrentUser();

  const displayName = user?.profile?.displayName ?? "EcoNews member";
  const username = user?.profile?.username;
  const initial = displayName.trim().charAt(0).toUpperCase() || "E";

  if (isLoading && !user) {
    return (
      <Screen>
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading your profile…</Text>
        </View>
      </Screen>
    );
  }

  if (isError && !user) {
    return (
      <Screen>
        <View style={styles.state}>
          <Ionicons
            name="cloud-offline-outline"
            size={36}
            color={colors.textMuted}
          />
          <Text style={styles.stateTitle}>Profile unavailable</Text>
          <Text style={styles.stateText}>
            {authErrorMessage(
              error,
              "We could not load your profile. Check your connection and try again.",
            )}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Try loading your profile again"
            onPress={() => void refetch()}
            style={({ pressed }) => [
              styles.retryButton,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.retryLabel}>Try again</Text>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headline}>Profile</Text>

        <View style={styles.card}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>{initial}</Text>
            </View>
            <View style={styles.identity}>
              <Text style={styles.name}>{displayName}</Text>
              {username ? (
                <Text style={styles.subtitle}>@{username}</Text>
              ) : null}
              {user?.email ? (
                <Text style={styles.subtitle}>{user.email}</Text>
              ) : null}
            </View>
          </View>

          {user?.profile?.bio ? (
            <Text style={styles.bio}>{user.profile.bio}</Text>
          ) : null}

          {user?.profile?.location ? (
            <View style={styles.metaRow}>
              <Ionicons
                name="location-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={styles.metaText}>{user.profile.location}</Text>
            </View>
          ) : null}

          {user?.profile?.websiteUrl ? (
            <View style={styles.metaRow}>
              <Ionicons
                name="link-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={styles.metaText} numberOfLines={1}>
                {user.profile.websiteUrl}
              </Text>
            </View>
          ) : null}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit your profile"
          onPress={() => router.push("/profile/edit")}
          style={({ pressed }) => [
            styles.editButton,
            pressed && styles.pressed,
          ]}
        >
          <Ionicons name="create-outline" size={20} color={colors.surface} />
          <Text style={styles.editLabel}>Edit profile</Text>
        </Pressable>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statValue}>{bookmarkCount}</Text>
            <Text style={styles.statLabel}>Bookmarks</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statValue}>
              {user?.emailVerified ? "Yes" : "No"}
            </Text>
            <Text style={styles.statLabel}>Email verified</Text>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Social</Text>
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open communities"
            onPress={() => router.push("/communities")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons name="globe-outline" size={18} color={colors.textMuted} />
            <Text style={styles.navLabel}>Communities</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open notifications"
            onPress={() => router.push("/notifications")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons
              name="notifications-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.navLabel}>Notifications</Text>
            {unreadCount > 0 ? (
              <View style={styles.countPill}>
                <Text style={styles.countPillLabel}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            ) : null}
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your messages"
            onPress={() => router.push("/messages")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons
              name="chatbubbles-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.navLabel}>Messages</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your friends"
            onPress={() => router.push("/friends")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons
              name="people-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.navLabel}>Friends</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open your friend requests"
            onPress={() => router.push("/friend-requests")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons
              name="person-add-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.navLabel}>Friend requests</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Progress</Text>
        <View style={styles.card}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Open daily challenges and points"
            onPress={() => router.push("/challenges")}
            style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
          >
            <Ionicons
              name="trophy-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.navLabel}>Challenges & points</Text>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Account</Text>
        <View style={styles.card}>
          <DetailRow
            icon="shield-checkmark-outline"
            label="Status"
            value={
              user ? accountStatusLabels[user.accountStatus] : "Unavailable"
            }
          />
          <DetailRow
            icon="calendar-outline"
            label="Member since"
            value={formatMemberSince(user?.createdAt)}
          />
          <DetailRow
            icon="ribbon-outline"
            label="Roles"
            value={user?.roles.length ? user.roles.join(", ") : "Member"}
          />
        </View>

        <Text style={styles.sectionTitle}>Preferences</Text>
        <View style={styles.card}>
          <DetailRow
            icon="color-palette-outline"
            label="Appearance"
            value={
              user?.settings ? themeLabels[user.settings.theme] : "Match device"
            }
          />
          <DetailRow
            icon="notifications-outline"
            label="Push notifications"
            value={
              user?.settings
                ? user.settings.pushEnabled
                  ? "On"
                  : "Off"
                : "Unavailable"
            }
          />
          <DetailRow
            icon="language-outline"
            label="Language"
            value={user?.settings?.language.toUpperCase() ?? "EN"}
          />
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Sign out"
          accessibilityState={{ disabled: isSigningOut, busy: isSigningOut }}
          disabled={isSigningOut}
          onPress={signOut}
          style={({ pressed }) => [
            styles.signOutButton,
            isSigningOut && styles.disabled,
            pressed && !isSigningOut && styles.pressed,
          ]}
        >
          {isSigningOut ? (
            <ActivityIndicator color={colors.danger} />
          ) : (
            <>
              <Ionicons
                name="log-out-outline"
                size={20}
                color={colors.danger}
              />
              <Text style={styles.signOutLabel}>Sign out</Text>
            </>
          )}
        </Pressable>

        <Text style={styles.version}>EcoNews v1.0.0</Text>
      </ScrollView>
    </Screen>
  );
}

function DetailRow({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Ionicons name={icon} size={18} color={colors.textMuted} />
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  state: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    padding: spacing.xl,
  },
  stateTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  stateText: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.textMuted,
    textAlign: "center",
  },
  retryButton: {
    marginTop: spacing.sm,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  retryLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.primary,
  },
  headline: {
    fontSize: 28,
    fontWeight: "800",
    color: colors.text,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  identityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent,
    borderWidth: 2,
    borderColor: colors.secondary,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 24,
    fontWeight: "800",
    color: colors.primary,
  },
  identity: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.text,
  },
  subtitle: {
    fontSize: 13,
    color: colors.textMuted,
  },
  bio: {
    fontSize: 14,
    lineHeight: 21,
    color: colors.text,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  metaText: {
    flex: 1,
    fontSize: 13,
    color: colors.textMuted,
  },
  statsRow: {
    flexDirection: "row",
    gap: spacing.md,
  },
  stat: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: "center",
    gap: spacing.xs,
  },
  statValue: {
    fontSize: 22,
    fontWeight: "800",
    color: colors.primary,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textMuted,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.6,
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  editButton: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
  },
  editLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.surface,
  },
  navRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 44,
  },
  navLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  countPill: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: colors.danger,
    alignItems: "center",
    justifyContent: "center",
  },
  countPillLabel: {
    fontSize: 10,
    fontWeight: "800",
    color: colors.surface,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    minHeight: 36,
  },
  detailLabel: {
    flex: 1,
    fontSize: 14,
    color: colors.text,
  },
  detailValue: {
    maxWidth: "50%",
    fontSize: 13,
    fontWeight: "600",
    color: colors.textMuted,
    textAlign: "right",
  },
  signOutButton: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  signOutLabel: {
    fontSize: 15,
    fontWeight: "700",
    color: colors.danger,
  },
  disabled: {
    opacity: 0.6,
  },
  pressed: {
    opacity: 0.7,
  },
  version: {
    textAlign: "center",
    fontSize: 11,
    color: colors.textMuted,
    marginTop: spacing.md,
  },
});
