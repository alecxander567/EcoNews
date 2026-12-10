import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Switch,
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
import { UserAvatar } from "../../../components/ui/UserAvatar";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import {
  useCommunities,
  useCreateCommunity,
  useJoinCommunity,
  useReceivedCommunityInvitations,
  useRespondToCommunityInvitation,
} from "../hooks/useCommunities";
import type { Community } from "../types/communities";

const SEARCH_DEBOUNCE_MS = 300;

function CommunityRow({ community }: { community: Community }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const join = useJoinCommunity(community.id);
  const isMember =
    community.viewer.role !== null && community.viewer.status === "ACTIVE";
  const isPending =
    community.viewer.role !== null && community.viewer.status === "PENDING";
  const isBanned = community.viewer.status === "BANNED";

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Open ${community.name}`}
      onPress={() =>
        router.push({
          pathname: "/communities/[communityId]",
          params: { communityId: community.id },
        })
      }
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {community.coverUrl ? (
        <Image
          source={{ uri: community.coverUrl }}
          style={styles.coverThumb}
          accessibilityLabel={`${community.name} cover photo`}
        />
      ) : (
        <View style={[styles.coverThumb, styles.coverThumbFallback]}>
          <Ionicons name="leaf-outline" size={22} color={colors.primary} />
        </View>
      )}

      <View style={styles.rowInfo}>
        <Text style={styles.name} numberOfLines={1}>
          {community.name}
        </Text>
        <Text style={styles.meta} numberOfLines={2}>
          {community.description ?? "A public EcoNews community."}
        </Text>
        <Text style={styles.count}>
          {community.memberCount}{" "}
          {community.memberCount === 1 ? "member" : "members"}
          {community.requiresPostApproval ? " · posts reviewed" : ""}
        </Text>
      </View>

      {isMember ? (
        <Text style={styles.rowStatus}>Joined</Text>
      ) : isPending ? (
        <Text style={styles.rowStatus}>Request pending</Text>
      ) : isBanned ? (
        <Text style={styles.rowStatus}>Banned</Text>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Join ${community.name}`}
          accessibilityState={{
            busy: join.isPending,
            disabled: join.isPending,
          }}
          disabled={join.isPending}
          onPress={() => join.mutate()}
          style={({ pressed }) => [
            styles.action,
            join.isPending && styles.disabled,
            pressed && !join.isPending && styles.pressed,
          ]}
        >
          {join.isPending ? (
            <ActivityIndicator size="small" color={colors.onPrimary} />
          ) : (
            <Text style={styles.actionLabel}>Join</Text>
          )}
        </Pressable>
      )}
    </Pressable>
  );
}

function CreateCommunityForm({ onDone }: { onDone: () => void }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [requiresApproval, setRequiresApproval] = useState(false);
  const create = useCreateCommunity();

  const canSubmit = name.trim().length >= 3 && !create.isPending;

  return (
    <View style={styles.form}>
      <Text style={styles.formTitle}>Start a community</Text>

      <Text style={styles.label}>Name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="e.g. River Guardians"
        placeholderTextColor={colors.textMuted}
        maxLength={120}
        accessibilityLabel="Community name"
        style={styles.input}
      />

      <Text style={styles.label}>Description</Text>
      <TextInput
        value={description}
        onChangeText={setDescription}
        placeholder="What should members share here?"
        placeholderTextColor={colors.textMuted}
        maxLength={2000}
        multiline
        accessibilityLabel="Community description"
        style={[styles.input, styles.multiline]}
      />

      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={styles.label}>Review posts before publishing</Text>
          <Text style={styles.hint}>
            Moderators approve each post before other members see it.
          </Text>
        </View>
        <Switch
          value={requiresApproval}
          onValueChange={setRequiresApproval}
          trackColor={{ false: colors.border, true: colors.secondary }}
          thumbColor={colors.onPrimary}
          accessibilityLabel="Require post approval"
        />
      </View>

      {create.isError ? (
        <Text style={styles.formError}>
          The community could not be created. Try a different name or slug.
        </Text>
      ) : null}

      <View style={styles.formActions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancel community creation"
          onPress={onDone}
          style={({ pressed }) => [
            styles.secondaryButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.secondaryLabel}>Cancel</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Create community"
          accessibilityState={{ busy: create.isPending, disabled: !canSubmit }}
          disabled={!canSubmit}
          onPress={() => {
            create.mutate(
              {
                name: name.trim(),
                ...(description.trim()
                  ? { description: description.trim() }
                  : {}),
                requiresPostApproval: requiresApproval,
              },
              {
                onSuccess: (community) => {
                  onDone();
                  router.push({
                    pathname: "/communities/[communityId]",
                    params: { communityId: community.id },
                  });
                },
              },
            );
          }}
          style={({ pressed }) => [
            styles.actionButton,
            !canSubmit && styles.disabled,
            pressed && canSubmit && styles.pressed,
          ]}
        >
          {create.isPending ? (
            <ActivityIndicator color={colors.onPrimary} />
          ) : (
            <Text style={styles.actionLabel}>Create</Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

export function CommunitiesScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const { data, isPending, isError, refetch } = useCommunities(search);
  const invitations = useReceivedCommunityInvitations();
  const respond = useRespondToCommunityInvitation();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);

  const communities = data?.items ?? [];

  if (isPending && !data) {
    return (
      <Screen edges={["top", "left", "right"]}>
        <LoadingState label="Loading communities…" />
      </Screen>
    );
  }

  if (isError && !data) {
    return (
      <Screen edges={["top", "left", "right"]}>
        <ErrorState
          message="Could not load communities. Check your connection and try again."
          onRetry={() => void refetch()}
        />
      </Screen>
    );
  }

  return (
    <Screen edges={["top", "left", "right"]}>
      <FlatList
        data={communities}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Communities</Text>
            <Text style={styles.subtitle}>
              Join interest-based groups and share environmental action.
            </Text>

            <View style={styles.searchField}>
              <Ionicons
                name="search-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                value={term}
                onChangeText={setTerm}
                placeholder="Search communities"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                returnKeyType="search"
                accessibilityLabel="Search communities"
                style={styles.input}
              />
            </View>

            {isCreating ? (
              <CreateCommunityForm onDone={() => setIsCreating(false)} />
            ) : (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Start a community"
                onPress={() => setIsCreating(true)}
                style={({ pressed }) => [
                  styles.createButton,
                  pressed && styles.pressed,
                ]}
              >
                <Ionicons
                  name="add-circle-outline"
                  size={20}
                  color={colors.onPrimary}
                />
                <Text style={styles.createLabel}>Start a community</Text>
              </Pressable>
            )}

            {invitations.data && invitations.data.items.length > 0 ? (
              <View style={styles.invitations}>
                <Text style={styles.sectionTitle}>Community invitations</Text>

                {invitations.data.items.map((invitation) => {
                  const acceptBusy =
                    respond.accept.isPending &&
                    respond.accept.variables?.invitationId === invitation.id;
                  const declineBusy =
                    respond.decline.isPending &&
                    respond.decline.variables?.invitationId === invitation.id;

                  return (
                    <View key={invitation.id} style={styles.invitationRow}>
                      <UserAvatar
                        name={
                          invitation.inviter.displayName ||
                          invitation.inviter.username
                        }
                        avatarUrl={invitation.inviter.avatarUrl}
                        size={36}
                      />
                      <View style={styles.invitationInfo}>
                        <Text style={styles.invitationTitle} numberOfLines={1}>
                          {invitation.community.name}
                        </Text>
                        <Text style={styles.invitationMeta} numberOfLines={2}>
                          {invitation.inviter.displayName ||
                            invitation.inviter.username ||
                            "A community member"}{" "}
                          invited you to join.
                        </Text>
                      </View>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Accept the invitation to ${invitation.community.name}`}
                        accessibilityState={{
                          busy: acceptBusy,
                          disabled: acceptBusy || declineBusy,
                        }}
                        disabled={acceptBusy || declineBusy}
                        onPress={() =>
                          respond.accept.mutate({
                            invitationId: invitation.id,
                          })
                        }
                        style={({ pressed }) => [
                          styles.inviteAccept,
                          (acceptBusy || declineBusy) && styles.disabled,
                          pressed && !acceptBusy && styles.pressed,
                        ]}
                      >
                        {acceptBusy ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.onPrimary}
                          />
                        ) : (
                          <Text style={styles.inviteAcceptLabel}>Accept</Text>
                        )}
                      </Pressable>

                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={`Decline the invitation to ${invitation.community.name}`}
                        accessibilityState={{
                          busy: declineBusy,
                          disabled: acceptBusy || declineBusy,
                        }}
                        disabled={acceptBusy || declineBusy}
                        onPress={() =>
                          respond.decline.mutate({
                            invitationId: invitation.id,
                          })
                        }
                        style={({ pressed }) => [
                          styles.inviteDecline,
                          (acceptBusy || declineBusy) && styles.disabled,
                          pressed && !declineBusy && styles.pressed,
                        ]}
                      >
                        {declineBusy ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.textMuted}
                          />
                        ) : (
                          <Text style={styles.inviteDeclineLabel}>Decline</Text>
                        )}
                      </Pressable>
                    </View>
                  );
                })}

                {respond.accept.isError || respond.decline.isError ? (
                  <Text style={styles.formError}>
                    That invitation could not be updated. Try again.
                  </Text>
                ) : null}
              </View>
            ) : null}

            {data && communities.length === 0 ? (
              <EmptyState
                icon="🌱"
                title={
                  search ? "No matching communities" : "No communities yet"
                }
                message={
                  search
                    ? `Nothing matches “${search}”. Try a different search.`
                    : "Start the first one and invite your friends."
                }
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => <CommunityRow community={item} />}
      />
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
    invitations: {
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.secondary,
      backgroundColor: colors.accent,
      padding: spacing.md,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      textTransform: "uppercase",
      letterSpacing: 0.6,
      color: colors.textMuted,
    },
    invitationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
    },
    invitationInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    invitationTitle: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    invitationMeta: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    inviteAccept: {
      minHeight: 38,
      minWidth: 64,
      paddingHorizontal: spacing.sm,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    inviteAcceptLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    inviteDecline: {
      minHeight: 38,
      paddingHorizontal: spacing.sm,
      alignItems: "center",
      justifyContent: "center",
    },
    inviteDeclineLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    searchField: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 48,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
    },
    input: {
      flex: 1,
      fontSize: 15,
      color: colors.text,
    },
    multiline: {
      minHeight: 88,
      textAlignVertical: "top",
      paddingVertical: spacing.sm,
    },
    createButton: {
      minHeight: 48,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: spacing.sm,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    createLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    form: {
      gap: spacing.sm,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    formTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    label: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.text,
    },
    hint: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
    },
    switchText: {
      flex: 1,
      gap: spacing.xs,
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    formActions: {
      flexDirection: "row",
      gap: spacing.sm,
    },
    secondaryButton: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    secondaryLabel: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    actionButton: {
      flex: 1,
      minHeight: 44,
      borderRadius: radius.md,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    actionLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    row: {
      minHeight: 88,
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      padding: spacing.md,
    },
    rowInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    coverThumb: {
      width: 56,
      height: 56,
      borderRadius: radius.sm,
      backgroundColor: colors.accent,
    },
    coverThumbFallback: {
      alignItems: "center",
      justifyContent: "center",
    },
    name: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      fontSize: 13,
      lineHeight: 18,
      color: colors.textMuted,
    },
    count: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.primary,
    },
    rowStatus: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    action: {
      minHeight: 40,
      minWidth: 64,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
      textAlign: "center",
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
