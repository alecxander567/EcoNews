import "react-native-gesture-handler";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthLoadingScreen } from "../src/features/auth/screens/AuthLoadingScreen";
import { ConnectionErrorScreen } from "../src/components/ui/ConnectionErrorScreen";
import { ServerWakeOverlay } from "../src/components/ui/ServerWakeOverlay";
import { useAuthBootstrap } from "../src/features/auth/hooks/useAuthBootstrap";
import { useServerForegroundWake } from "../src/hooks/useServerForegroundWake";
import {
  useNotificationDeepLinks,
  usePushRegistration,
} from "../src/features/notifications/hooks/usePushNotifications";
import { createQueryClient } from "../src/lib/query/queryClient";
import { useTheme } from "../src/theme";

function RootNavigator() {
  const { colors, scheme } = useTheme();
  const headerTintColor = scheme === "dark" ? colors.text : colors.onPrimary;
  const headerStyle = {
    backgroundColor: scheme === "dark" ? colors.surface : colors.primary,
  };
  const { status, retry } = useAuthBootstrap();

  useServerForegroundWake(status !== "booting");
  usePushRegistration(status === "authenticated");
  useNotificationDeepLinks(status === "authenticated");

  if (status === "booting") {
    return <AuthLoadingScreen />;
  }

  if (status === "unreachable") {
    return <ConnectionErrorScreen onRetry={retry} />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerTintColor,
        headerStyle,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      {/* The reset flow can be opened whether or not a session exists. */}
      <Stack.Screen name="reset-password" options={{ presentation: "modal" }} />
      <Stack.Screen name="new-password" options={{ presentation: "modal" }} />

      <Stack.Protected guard={status === "authenticated"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="article/[id]"
          options={{
            headerShown: true,
            title: "Article",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: true,
            title: "Search",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="submit-article"
          options={{
            headerShown: true,
            title: "Submit a story",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]"
          options={{
            headerShown: true,
            title: "Community",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/members"
          options={{
            headerShown: true,
            title: "Members",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/new-post"
          options={{
            headerShown: true,
            title: "New post",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/join-requests"
          options={{
            headerShown: true,
            title: "Join requests",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/invite"
          options={{
            headerShown: true,
            title: "Invite friends",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/pending"
          options={{
            headerShown: true,
            title: "Pending review",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/invitations"
          options={{
            headerShown: true,
            title: "Invitations",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/posts/[postId]"
          options={{
            headerShown: true,
            title: "Post",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="messages/index"
          options={{
            headerShown: true,
            title: "Messages",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="messages/[conversationId]"
          options={{
            headerShown: true,
            title: "Chat",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="challenges"
          options={{
            headerShown: true,
            title: "Challenges",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="notifications"
          options={{
            headerShown: true,
            title: "Notifications",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="friends"
          options={{
            headerShown: true,
            title: "Friends",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="find-friends"
          options={{
            headerShown: true,
            title: "Find people",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="friend-requests"
          options={{
            headerShown: true,
            title: "Friend requests",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="profile/edit"
          options={{
            headerShown: true,
            title: "Edit profile",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="admin/reports"
          options={{
            headerShown: true,
            title: "Reported content",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="admin/submissions"
          options={{
            headerShown: true,
            title: "Submitted stories",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="admin/members"
          options={{
            headerShown: true,
            title: "Members & roles",
            headerTintColor,
            headerStyle,
          }}
        />
        <Stack.Screen
          name="admin/audit-log"
          options={{
            headerShown: true,
            title: "Audit log",
            headerTintColor,
            headerStyle,
          }}
        />
      </Stack.Protected>

      <Stack.Protected guard={status === "unauthenticated"}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="forgot-password" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);
  const { scheme } = useTheme();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style={scheme === "dark" ? "light" : "dark"} />
          <RootNavigator />
          <ServerWakeOverlay />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
