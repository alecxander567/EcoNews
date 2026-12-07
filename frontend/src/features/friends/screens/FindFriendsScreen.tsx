import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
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
import { useSendFriendRequest, useUserSearch } from "../hooks/useFriends";
import type { UserSearchResult } from "../types/friends";

const MIN_SEARCH_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

function memberName(result: UserSearchResult): string {
  return result.displayName || result.username || "EcoNews member";
}

function RelationshipAction({
  result,
  isSending,
  onSend,
}: {
  result: UserSearchResult;
  isSending: boolean;
  onSend: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (result.relationship === "FRIEND") {
    return <Text style={styles.rowStatus}>Friends</Text>;
  }

  if (result.relationship === "PENDING_SENT") {
    return <Text style={styles.rowStatus}>Request sent</Text>;
  }

  if (result.relationship === "PENDING_RECEIVED") {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Respond to the friend request from ${memberName(
          result,
        )}`}
        onPress={() => router.push("/friend-requests")}
        style={({ pressed }) => [
          styles.action,
          styles.secondaryAction,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.secondaryLabel}>Respond</Text>
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Send a friend request to ${memberName(result)}`}
      accessibilityState={{ busy: isSending, disabled: isSending }}
      disabled={isSending}
      onPress={onSend}
      style={({ pressed }) => [
        styles.action,
        isSending && styles.disabled,
        pressed && !isSending && styles.pressed,
      ]}
    >
      {isSending ? (
        <ActivityIndicator size="small" color={colors.onPrimary} />
      ) : (
        <Text style={styles.actionLabel}>Add</Text>
      )}
    </Pressable>
  );
}

function ResultRow({
  result,
  isSending,
  onSend,
}: {
  result: UserSearchResult;
  isSending: boolean;
  onSend: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const name = memberName(result);
  const handle = result.username ? `@${result.username}` : "EcoNews member";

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
          {handle}
          {result.location ? ` · ${result.location}` : ""}
        </Text>
      </View>
      <RelationshipAction
        result={result}
        isSending={isSending}
        onSend={onSend}
      />
    </View>
  );
}

export function FindFriendsScreen() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [term, setTerm] = useState("");
  const [search, setSearch] = useState("");
  const { data, isPending, isError, refetch } = useUserSearch(search);
  const sendRequest = useSendFriendRequest();

  useEffect(() => {
    const timer = setTimeout(() => setSearch(term.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [term]);

  const results = data?.items ?? [];
  const canSearch = search.length >= MIN_SEARCH_LENGTH;

  return (
    <Screen>
      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Find people</Text>
            <Text style={styles.subtitle}>
              Search by username or display name, then send a friend request.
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
                placeholder="Search EcoNews members"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="search"
                accessibilityLabel="Search EcoNews members"
                style={styles.input}
              />
              {term ? (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Clear search"
                  onPress={() => setTerm("")}
                  style={styles.clearButton}
                >
                  <Ionicons
                    name="close-circle"
                    size={18}
                    color={colors.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>

            {sendRequest.isError ? (
              <Text style={styles.formError}>
                That request could not be sent. Please try again.
              </Text>
            ) : null}

            {!canSearch ? (
              <Text style={styles.empty}>
                Type at least {MIN_SEARCH_LENGTH} characters to search.
              </Text>
            ) : null}

            {canSearch && isPending && !data ? (
              <ActivityIndicator color={colors.primary} />
            ) : null}

            {canSearch && isError && !data ? (
              <View style={styles.inlineState}>
                <Text style={styles.empty}>
                  Could not load people. Check your connection and try again.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading people again"
                  onPress={() => void refetch()}
                  style={styles.retryButton}
                >
                  <Text style={styles.retryLabel}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {canSearch && data && results.length === 0 ? (
              <Text style={styles.empty}>No members match “{search}”.</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const isSending =
            sendRequest.isPending &&
            sendRequest.variables?.receiverId === item.id;

          return (
            <ResultRow
              result={item}
              isSending={isSending}
              onSend={() => sendRequest.mutate({ receiverId: item.id })}
            />
          );
        }}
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
    clearButton: {
      width: 32,
      height: 32,
      alignItems: "center",
      justifyContent: "center",
    },
    formError: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    empty: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.textMuted,
    },
    inlineState: {
      gap: spacing.sm,
      alignItems: "flex-start",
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
      minHeight: 76,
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
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.primary,
    },
    rowInfo: {
      flex: 1,
      gap: spacing.xs,
    },
    name: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
    },
    meta: {
      fontSize: 13,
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
    actionLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.onPrimary,
    },
    secondaryAction: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.primary,
    },
    secondaryLabel: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.primary,
    },
    rowStatus: {
      fontSize: 13,
      fontWeight: "700",
      color: colors.textMuted,
    },
    disabled: {
      opacity: 0.6,
    },
    pressed: {
      opacity: 0.7,
    },
  });
