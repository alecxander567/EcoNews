import Ionicons from "@expo/vector-icons/Ionicons";
import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  radius,
  spacing,
  useTheme,
  useThemedStyles,
  type ThemeColors,
} from "../../../theme";
import type { PlatformRole } from "../../auth/types/auth";

export function AdminStatCard({
  icon,
  label,
  value,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  value: number;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function AdminNavRow({
  icon,
  label,
  description,
  badge,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>["name"];
  label: string;
  description?: string;
  badge?: number;
  onPress: () => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.navRow, pressed && styles.pressed]}
    >
      <View style={styles.navIcon}>
        <Ionicons name={icon} size={20} color={colors.primary} />
      </View>
      <View style={styles.navText}>
        <Text style={styles.navLabel}>{label}</Text>
        {description ? (
          <Text style={styles.navDescription}>{description}</Text>
        ) : null}
      </View>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeLabel}>{badge > 99 ? "99+" : badge}</Text>
        </View>
      ) : null}
      <Ionicons
        name="chevron-forward-outline"
        size={16}
        color={colors.textMuted}
      />
    </Pressable>
  );
}

function getRoleStyle(
  role: PlatformRole,
  colors: ThemeColors,
): { backgroundColor: string; color: string } {
  switch (role) {
    case "MODERATOR":
      return { backgroundColor: colors.accent, color: colors.primary };
    case "ADMIN":
      return { backgroundColor: colors.primary, color: colors.onPrimary };
    case "SUPER_ADMIN":
      return { backgroundColor: colors.danger, color: colors.onDanger };
    default:
      return { backgroundColor: colors.surfaceMuted, color: colors.textMuted };
  }
}

export function RoleBadge({ role }: { role: PlatformRole }) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  const palette = getRoleStyle(role, colors);

  return (
    <View
      style={[styles.roleBadge, { backgroundColor: palette.backgroundColor }]}
    >
      <Text style={[styles.roleBadgeLabel, { color: palette.color }]}>
        {role.replace("_", " ")}
      </Text>
    </View>
  );
}

export interface ChipOption<T extends string | number | null> {
  value: T;
  label: string;
}

export function FilterChips<T extends string | number | null>({
  options,
  selected,
  onSelect,
}: {
  options: ChipOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
}) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.chipRow}>
      {options.map((option) => {
        const active = option.value === selected;

        return (
          <Pressable
            key={String(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(option.value)}
            style={({ pressed }) => [
              styles.chip,
              active && styles.chipActive,
              pressed && styles.pressed,
            ]}
          >
            <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function PaginationBar({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  const styles = useThemedStyles(createStyles);
  const { colors } = useTheme();
  if (totalPages <= 1) {
    return null;
  }

  return (
    <View style={styles.pagination}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Previous page"
        accessibilityState={{ disabled: page <= 1 }}
        disabled={page <= 1}
        onPress={() => onPage(page - 1)}
        style={({ pressed }) => [
          styles.pageButton,
          page <= 1 && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Ionicons name="chevron-back" size={16} color={colors.primary} />
        <Text style={styles.pageLabel}>Previous</Text>
      </Pressable>

      <Text style={styles.pageStatus}>
        {page} / {totalPages}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Next page"
        accessibilityState={{ disabled: page >= totalPages }}
        disabled={page >= totalPages}
        onPress={() => onPage(page + 1)}
        style={({ pressed }) => [
          styles.pageButton,
          page >= totalPages && styles.disabled,
          pressed && styles.pressed,
        ]}
      >
        <Text style={styles.pageLabel}>Next</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.primary} />
      </Pressable>
    </View>
  );
}

export function AdminSectionTitle({ children }: { children: string }) {
  const styles = useThemedStyles(createStyles);
  return <Text style={styles.sectionTitle}>{children}</Text>;
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    stat: {
      flex: 1,
      minWidth: 132,
      alignItems: "center",
      gap: 2,
      backgroundColor: colors.surface,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: spacing.md,
      paddingHorizontal: spacing.sm,
    },
    statValue: {
      fontSize: 20,
      fontWeight: "800",
      color: colors.text,
    },
    statLabel: {
      fontSize: 11,
      fontWeight: "600",
      color: colors.textMuted,
      textAlign: "center",
    },
    navRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.md,
      minHeight: 56,
    },
    navIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.accent,
      alignItems: "center",
      justifyContent: "center",
    },
    navText: {
      flex: 1,
      gap: 2,
    },
    navLabel: {
      fontSize: 15,
      fontWeight: "700",
      color: colors.text,
    },
    navDescription: {
      fontSize: 12,
      lineHeight: 17,
      color: colors.textMuted,
    },
    badge: {
      minWidth: 22,
      height: 22,
      paddingHorizontal: 6,
      borderRadius: 11,
      backgroundColor: colors.danger,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeLabel: {
      fontSize: 11,
      fontWeight: "800",
      color: colors.onDanger,
    },
    roleBadge: {
      borderRadius: radius.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
    },
    roleBadgeLabel: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 0.4,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: spacing.xs,
    },
    chip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      borderRadius: radius.sm,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      minHeight: 32,
      justifyContent: "center",
    },
    chipActive: {
      borderColor: colors.primary,
      backgroundColor: colors.primary,
    },
    chipLabel: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    chipLabelActive: {
      color: colors.onPrimary,
    },
    pagination: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: spacing.sm,
      paddingVertical: spacing.md,
    },
    pageButton: {
      flexDirection: "row",
      alignItems: "center",
      gap: spacing.xs,
      minHeight: 40,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    pageLabel: {
      fontSize: 12,
      fontWeight: "700",
      color: colors.primary,
    },
    pageStatus: {
      fontSize: 12,
      fontWeight: "600",
      color: colors.textMuted,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      color: colors.textMuted,
      marginTop: spacing.sm,
    },
    disabled: {
      opacity: 0.5,
    },
    pressed: {
      opacity: 0.7,
    },
  });
