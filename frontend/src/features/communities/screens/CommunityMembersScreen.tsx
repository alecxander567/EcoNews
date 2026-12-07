import Ionicons from "@expo/vector-icons/Ionicons";
import { useLocalSearchParams } from "expo-router";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { useCommunityMembers } from "../hooks/useCommunities";
import type { CommunityMember } from "../types/communities";

const ROLE_LABELS = {
  OWNER: "Owner",
  ADMIN: "Admin",
  MODERATOR: "Moderator",
  MEMBER: "Member",
} as const;

function MemberRow({ member }: { member: CommunityMember }) {
  const styles = useThemedStyles(createStyles);
  const name = member.displayName || member.username || "EcoNews member";

  return (
    <View style={styles.row}>
      <View style={styles.avatar}>
        <Text style={styles.avatarLetter}>
          {name.trim().charAt(0).toUpperCase() || "E"}
        </Text>
      </View>
      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {member.username ? `@${member.username}` : "EcoNews member"}
        </Text>
      </View>
      {member.status === "BANNED" ? (
        <Text style={styles.banned}>Banned</Text>
      ) : (
        <Text style={styles.role}>{ROLE_LABELS[member.role]}</Text>
      )}
    </View>
  );
}

export function CommunityMembersScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ communityId?: string | string[] }>();
  const communityId = Array.isArray(params.communityId)
    ? params.communityId[0]
    : (params.communityId ?? "");
  const { data, isPending, isError, refetch } =
    useCommunityMembers(communityId);

  return (
    <Screen>
      <FlatList
        data={data?.items ?? []}
        keyExtractor={(item) => item.userId}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Members</Text>
            <Text style={styles.subtitle}>
              {data?.total ?? 0} {data?.total === 1 ? "member" : "members"} in
              this community.
            </Text>

            {isPending && !data ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {isError && !data ? (
              <View style={styles.inlineState}>
                <Text style={styles.empty}>
                  Could not load members. Check your connection and try again.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading members again"
                  onPress={() => void refetch()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryLabel}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {data && data.items.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons
                  name="people-outline"
                  size={40}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyTitle}>No members yet</Text>
                <Text style={styles.empty}>
                  Members appear here after they join the community.
                </Text>
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => <MemberRow member={item} />}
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
      fontSize: 28,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 14,
      lineHeight: 21,
      color: colors.textMuted,
    },
    inlineState: {
      gap: spacing.sm,
      alignItems: "flex-start",
    },
    emptyState: {
      alignItems: "center",
      gap: spacing.sm,
      paddingVertical: spacing.xl,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: "700",
      color: colors.text,
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: "center",
    },
    retryButton: {
      minHeight: 44,
      paddingHorizontal: spacing.lg,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    retryLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    row: {
      minHeight: 68,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    avatar: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.primary,
    },
    rowInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    name: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      fontSize: 12,
      color: colors.textMuted,
    },
    role: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    banned: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.danger,
    },
  });
