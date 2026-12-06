import "react-native-gesture-handler";

import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useState } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthLoadingScreen } from "../src/features/auth/screens/AuthLoadingScreen";
import { useAuthBootstrap } from "../src/features/auth/hooks/useAuthBootstrap";
import {
  useNotificationDeepLinks,
  usePushRegistration,
} from "../src/features/notifications/hooks/usePushNotifications";
import { createQueryClient } from "../src/lib/query/queryClient";
import { colors } from "../src/theme";

function RootNavigator() {
  const status = useAuthBootstrap();

  usePushRegistration(status === "authenticated");
  useNotificationDeepLinks(status === "authenticated");

  if (status === "booting") {
    return <AuthLoadingScreen />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.surface },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Protected guard={status === "authenticated"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="article/[id]"
          options={{
            headerShown: true,
            title: "Article",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: true,
            title: "Search",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="submit-article"
          options={{
            headerShown: true,
            title: "Submit a story",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]"
          options={{
            headerShown: true,
            title: "Community",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/members"
          options={{
            headerShown: true,
            title: "Members",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/new-post"
          options={{
            headerShown: true,
            title: "New post",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/join-requests"
          options={{
            headerShown: true,
            title: "Join requests",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/invite"
          options={{
            headerShown: true,
            title: "Invite friends",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/pending"
          options={{
            headerShown: true,
            title: "Pending review",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/invitations"
          options={{
            headerShown: true,
            title: "Invitations",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="communities/[communityId]/posts/[postId]"
          options={{
            headerShown: true,
            title: "Post",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="messages/index"
          options={{
            headerShown: true,
            title: "Messages",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="messages/[conversationId]"
          options={{
            headerShown: true,
            title: "Chat",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="challenges"
          options={{
            headerShown: true,
            title: "Challenges",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="notifications"
          options={{
            headerShown: true,
            title: "Notifications",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="friends"
          options={{
            headerShown: true,
            title: "Friends",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="find-friends"
          options={{
            headerShown: true,
            title: "Find people",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="friend-requests"
          options={{
            headerShown: true,
            title: "Friend requests",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="profile/edit"
          options={{
            headerShown: true,
            title: "Edit profile",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="admin/reports"
          options={{
            headerShown: true,
            title: "Reported content",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="admin/submissions"
          options={{
            headerShown: true,
            title: "Submitted stories",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="admin/members"
          options={{
            headerShown: true,
            title: "Members & roles",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
        <Stack.Screen
          name="admin/audit-log"
          options={{
            headerShown: true,
            title: "Audit log",
            headerTintColor: colors.surface,
            headerStyle: { backgroundColor: colors.primary },
          }}
        />
      </Stack.Protected>

      <Stack.Protected guard={status === "unauthenticated"}>
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  const [queryClient] = useState(createQueryClient);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <StatusBar style="dark" />
          <RootNavigator />
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
