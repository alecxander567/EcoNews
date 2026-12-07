import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { Screen } from "../../../components/ui/Screen";
import { EmptyState, ErrorState } from "../../../components/ui/StateViews";
import type { PlatformRole } from "../../auth/types/auth";
import { useDebounce } from "../../../hooks/useDebounce";
import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import { AdminGate } from "../components/AdminGate";
import { RoleBadge } from "../components/AdminWidgets";
import {
  useAdminUserSearch,
  useUpdateUserRoles,
  useUserRoles,
} from "../hooks/useAdmin";
import { useAdminAccess } from "../hooks/useAdminAccess";
import type { AdminUserSearchResult } from "../types/admin";

const ASSIGNABLE_ROLES: PlatformRole[] = [
  "USER",
  "MODERATOR",
  "ADMIN",
  "SUPER_ADMIN",
];

export function AdminMembersScreen() {
  return (
    <AdminGate minimumRole="ADMIN">
      <AdminMembersContent />
    </AdminGate>
  );
}

function AdminMembersContent() {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search.trim(), 350);
  const results = useAdminUserSearch(debounced);
  const [selected, setSelected] = useState<AdminUserSearchResult | null>(null);

  const items = results.data?.items ?? [];

  return (
    <Screen>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Members & roles</Text>
            <Text style={styles.subtitle}>
              Search for a member to inspect or change their platform roles.
              Community roles are managed separately inside each community.
            </Text>

            <View style={styles.searchRow}>
              <Ionicons
                name="search-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                value={search}
                onChangeText={setSearch}
                placeholder="Search by name or username"
                placeholderTextColor={colors.textMuted}
                autoCapitalize="none"
                autoCorrect={false}
                accessibilityLabel="Search members"
                style={styles.searchInput}
              />
              {results.isFetching ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : null}
            </View>

            {debounced.length > 0 && debounced.length < 2 ? (
              <Text style={styles.hint}>Type at least two characters.</Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Manage roles for ${item.displayName}`}
            onPress={() => setSelected(item)}
            style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarLetter}>
                {item.displayName.trim().charAt(0).toUpperCase() || "E"}
              </Text>
            </View>
            <View style={styles.rowText}>
              <Text style={styles.name}>{item.displayName}</Text>
              <Text style={styles.username}>@{item.username}</Text>
            </View>
            <Ionicons
              name="chevron-forward-outline"
              size={16}
              color={colors.textMuted}
            />
          </Pressable>
        )}
        ListEmptyComponent={
          results.isError ? (
            <ErrorState
              message="Member search failed. Check your connection and try again."
              onRetry={() => void results.refetch()}
            />
          ) : debounced.length < 2 ? (
            <EmptyState
              icon="🔎"
              title="Find a member"
              message="Search by display name or username to manage platform roles."
            />
          ) : results.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <EmptyState
              icon="🍃"
              title="No members found"
              message="Try a different name or username."
            />
          )
        }
      />

      <MemberRolesModal member={selected} onClose={() => setSelected(null)} />
    </Screen>
  );
}

function MemberRolesModal({
  member,
  onClose,
}: {
  member: AdminUserSearchResult | null;
  onClose: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const access = useAdminAccess();
  const rolesQuery = useUserRoles(member?.id ?? null);
  const update = useUpdateUserRoles();
  const [draft, setDraft] = useState<PlatformRole[]>([]);

  useEffect(() => {
    if (rolesQuery.data) {
      setDraft(rolesQuery.data.roles);
    }
  }, [rolesQuery.data]);

  const resetUpdate = update.reset;

  useEffect(() => {
    // Reset the mutation state and draft when a different member is opened.
    resetUpdate();
    setDraft([]);
  }, [member?.id, resetUpdate]);

  const toggle = (role: PlatformRole) => {
    setDraft((current) => {
      if (current.includes(role)) {
        return current.length === 1
          ? current
          : current.filter((item) => item !== role);
      }
      return [...current, role];
    });
  };

  const save = () => {
    if (!member || draft.length === 0) {
      return;
    }

    update.mutate({ userId: member.id, roles: draft }, { onSuccess: onClose });
  };

  return (
    <Modal
      visible={member !== null}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={styles.modalTitleBlock}>
              <Text style={styles.modalTitle}>{member?.displayName}</Text>
              <Text style={styles.modalSubtitle}>@{member?.username}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close role editor"
              onPress={onClose}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.pressed,
              ]}
            >
              <Ionicons name="close" size={20} color={colors.textMuted} />
            </Pressable>
          </View>

          <Text style={styles.fieldLabel}>Platform roles</Text>

          {rolesQuery.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : rolesQuery.isError ? (
            <Text style={styles.error}>
              Roles could not be loaded. Check your connection and try again.
            </Text>
          ) : (
            <View style={styles.roleOptions}>
              {ASSIGNABLE_ROLES.map((role) => {
                const selected = draft.includes(role);
                const adminTier = role === "ADMIN" || role === "SUPER_ADMIN";
                const lockedByRole = adminTier && !access.isSuperAdmin;

                return (
                  <Pressable
                    key={role}
                    accessibilityRole="checkbox"
                    accessibilityState={{
                      checked: selected,
                      disabled: lockedByRole,
                    }}
                    disabled={lockedByRole}
                    onPress={() => toggle(role)}
                    style={({ pressed }) => [
                      styles.roleOption,
                      selected && styles.roleOptionSelected,
                      lockedByRole && styles.disabled,
                      pressed && !lockedByRole && styles.pressed,
                    ]}
                  >
                    <Ionicons
                      name={selected ? "checkbox-outline" : "square-outline"}
                      size={18}
                      color={selected ? colors.primary : colors.textMuted}
                    />
                    <Text style={styles.roleOptionLabel}>
                      {role.replace("_", " ")}
                    </Text>
                    {lockedByRole ? (
                      <Ionicons
                        name="lock-closed-outline"
                        size={13}
                        color={colors.textMuted}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.rolePreview}>
            {draft.map((role) => (
              <RoleBadge key={role} role={role} />
            ))}
          </View>

          {!access.isSuperAdmin ? (
            <Text style={styles.hint}>
              Only a super admin can grant or revoke admin-tier roles.
            </Text>
          ) : null}

          {update.isError ? (
            <Text style={styles.error}>{update.error.message}</Text>
          ) : null}

          <View style={styles.modalActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cancel role changes"
              onPress={onClose}
              style={({ pressed }) => [
                styles.modalCancel,
                pressed && styles.pressed,
              ]}
            >
              <Text style={styles.modalCancelLabel}>Cancel</Text>
            </Pressable>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Save platform roles"
              accessibilityState={{
                busy: update.isPending,
                disabled: update.isPending || rolesQuery.isPending,
              }}
              disabled={update.isPending || rolesQuery.isPending}
              onPress={save}
              style={({ pressed }) => [
                styles.modalSave,
                (update.isPending || rolesQuery.isPending) && styles.disabled,
                pressed && styles.pressed,
              ]}
            >
              {update.isPending ? (
                <ActivityIndicator size="small" color={colors.onPrimary} />
              ) : (
                <Text style={styles.modalSaveLabel}>Save roles</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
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
    searchRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 48,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    searchInput: {
      flex: 1,
      fontSize: 14,
      color: colors.text,
    },
    hint: {
      fontSize: 12,
      lineHeight: 18,
      color: colors.textMuted,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      padding: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    avatar: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarLetter: {
      fontSize: 16,
      fontWeight: "800",
      color: colors.primary,
    },
    rowText: {
      flex: 1,
      gap: 2,
    },
    name: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.text,
    },
    username: {
      fontSize: 12,
      color: colors.textMuted,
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
      maxWidth: 440,
      gap: spacing.sm,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      padding: spacing.lg,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
      gap: spacing.sm,
    },
    modalTitleBlock: {
      flex: 1,
      gap: 2,
    },
    modalTitle: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    modalSubtitle: {
      fontSize: 12,
      color: colors.textMuted,
    },
    closeButton: {
      width: 36,
      height: 36,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.textMuted,
    },
    roleOptions: {
      gap: spacing.xs,
    },
    roleOption: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.sm,
      minHeight: 44,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
    },
    roleOptionSelected: {
      borderColor: colors.primary,
      backgroundColor: colors.surfaceMuted,
    },
    roleOptionLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: "600",
      color: colors.text,
    },
    rolePreview: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    error: {
      fontSize: 13,
      lineHeight: 19,
      color: colors.danger,
    },
    modalActions: {
      flexDirection: "row",
      gap: spacing.sm,
      marginTop: spacing.xs,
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
    modalSave: {
      flex: 1,
      minHeight: 46,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: radius.md,
      backgroundColor: colors.primary,
    },
    modalSaveLabel: {
      fontSize: 14,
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
