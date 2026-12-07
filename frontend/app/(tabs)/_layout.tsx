import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import type { ComponentProps } from "react";

import { useAdminAccess } from "../../src/features/admin/hooks/useAdminAccess";
import { useTheme } from "../../src/theme";

const tabIcons: Record<
  "index" | "communities" | "saved" | "profile" | "admin",
  ComponentProps<typeof Ionicons>["name"]
> = {
  index: "newspaper-outline",
  communities: "people-outline",
  saved: "bookmark-outline",
  profile: "person-outline",
  admin: "shield-checkmark-outline",
};

export default function TabLayout() {
  const access = useAdminAccess();
  const { colors } = useTheme();

  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarActiveBackgroundColor: colors.accent,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarIcon: ({ color, size }) => (
          <Ionicons
            name={tabIcons[route.name as keyof typeof tabIcons]}
            size={size}
            color={typeof color === "string" ? color : colors.textMuted}
          />
        ),
      })}
    >
      <Tabs.Screen name="index" options={{ title: "Feed" }} />
      <Tabs.Screen name="communities" options={{ title: "Communities" }} />
      <Tabs.Screen name="saved" options={{ title: "Bookmarks" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
      <Tabs.Screen
        name="admin"
        options={
          access.isStaff ? { title: "Admin" } : { href: null, title: "Admin" }
        }
      />
    </Tabs>
  );
}
