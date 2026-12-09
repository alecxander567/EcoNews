import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useFocusEffect } from "expo-router";
import { useCallback, type ComponentProps } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { RetryButton } from "../../../components/ui/RetryButton";
import { useCurrentUser } from "../../auth/hooks/useCurrentUser";
import { useSignOut } from "../../auth/hooks/useSignOut";
import { authErrorMessage } from "../../auth/utils/errors";
import type { AccountStatus } from "../../auth/types/auth";
import { useGamificationProfile } from "../../challenges/hooks/useChallenges";
import { useUnreadNotificationCount } from "../../notifications/hooks/useNotifications";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
  type ThemeMode,
} from "../../../theme";
import { ProfileAnalyticsCard } from "../components/ProfileAnalyticsCard";
import { useProfileAnalytics } from "../hooks/useProfileAnalytics";

const accountStatusLabels: Record<AccountStatus, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  DEACTIVATED: "Deactivated",
};

const themeLabels: Record<ThemeMode, string> = {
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
  const styles = useThemedStyles(createStyles);
  const { colors, mode, setMode } = useTheme();
  const unreadNotifications = useUnreadNotificationCount();
  const unreadCount = unreadNotifications.data?.count ?? 0;
  const analytics = useProfileAnalytics();
  const refetchAnalytics = analytics.refetch;
  const gamification = useGamificationProfile();
  const refetchGamification = gamification.refetch;
  const { signOut, isSigningOut } = useSignOut();
  const { data: user, error, isError, isLoading, refetch } = useCurrentUser();

  useFocusEffect(
    useCallback(() => {
      void refetchAnalytics();
      void refetchGamification();
    }, [refetchAnalytics, refetchGamification]),
  );

  const displayName = user?.profile?.displayName ?? "EcoNews member";
  const username = user?.profile?.username;
  const initial = displayName.trim().charAt(0).toUpperCase() || "E";
  const badges = gamification.data?.badges ?? [];
  const badgeTotal = gamification.data?.allBadges.length ?? 0;

  if (isLoading && !user) {
    return (
      <Screen edges={["top", "left", "right"]}>
        <View style={styles.state}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.stateText}>Loading your profile…</Text>
        </View>
      </Screen>
    );
  }

  if (isError && !user) {
    return (
      <Screen edges={["top", "left", "right"]}>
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
          <RetryButton
            accessibilityLabel="Try loading your profile again"
            onPress={() => void refetch()}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "left", "right"]}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.headline}>Profile</Text>

        <View style={styles.card}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              {user?.profile?.avatarUrl ? (
                <Image
                  source={{ uri: user.profile.avatarUrl }}
                  style={styles.avatarImage}
                  accessibilityLabel="Your profile photo"
                />
              ) : (
                <Text style={styles.avatarLetter}>{initial}</Text>
              )}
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

          {badges.length > 0 ? (
            <View style={styles.badgeGroup}>
              <View style={styles.badgeHeader}>
                <Ionicons
                  name="ribbon-outline"
                  size={14}
                  color={colors.textMuted}
                />
                <Text style={styles.badgeHeaderLabel}>
                  Badges {badges.length}
                  {badgeTotal > 0 ? `/${badgeTotal}` : ""}
                </Text>
              </View>
              <View style={styles.badgeChips}>
                {badges.map((entry) => (
                  <View key={entry.badge.id} style={styles.badgeChip}>
                    <Ionicons name="ribbon" size={12} color={colors.primary} />
                    <Text style={styles.badgeChipLabel} numberOfLines={1}>
                      {entry.badge.name}
                    </Text>
                  </View>
                ))}
              </View>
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
          <Ionicons name="create-outline" size={20} color={colors.onPrimary} />
          <Text style={styles.editLabel}>Edit profile</Text>
        </Pressable>

        <Text style={styles.sectionTitle}>Reading & interests</Text>
        <ProfileAnalyticsCard
          analytics={analytics.data}
          isPending={analytics.isPending}
          isError={analytics.isError}
          onRetry={() => void analytics.refetch()}
        />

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
          <View style={styles.detailRow}>
            <Ionicons
              name="color-palette-outline"
              size={18}
              color={colors.textMuted}
            />
            <Text style={styles.detailLabel}>Appearance</Text>
          </View>
          <View style={styles.themeOptions}>
            {(["SYSTEM", "LIGHT", "DARK"] as const).map((option) => {
              const active = mode === option;

              return (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={`Use ${themeLabels[option]} appearance`}
                  onPress={() => setMode(option)}
                  style={({ pressed }) => [
                    styles.themeOption,
                    active && styles.themeOptionActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text
                    style={[
                      styles.themeOptionLabel,
                      active && styles.themeOptionLabelActive,
                    ]}
                  >
                    {themeLabels[option]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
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
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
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

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    content: {
      padding: spacing.lg,
      paddingBottom: spacing.lg,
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
      alignSelf: "center",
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
    badgeGroup: {
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    badgeHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
    },
    badgeHeaderLabel: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.5,
      color: colors.textMuted,
    },
    badgeChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    badgeChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      maxWidth: "100%",
      paddingVertical: 4,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.sm,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    badgeChipLabel: {
      fontSize: 12,
      fontWeight: "600",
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
      overflow: "hidden",
      backgroundColor: colors.accent,
      borderWidth: 2,
      borderColor: colors.secondary,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarImage: {
      width: "100%",
      height: "100%",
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
      color: colors.onPrimary,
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
      color: colors.onDanger,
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
    themeOptions: {
      flexDirection: "row",
      gap: spacing.sm,
      paddingBottom: spacing.xs,
    },
    themeOption: {
      flex: 1,
      minHeight: 40,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: spacing.sm,
    },
    themeOptionActive: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    themeOptionLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    themeOptionLabelActive: {
      color: colors.onPrimary,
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
