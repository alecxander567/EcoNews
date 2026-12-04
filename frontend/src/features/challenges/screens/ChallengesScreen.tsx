import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  EmptyState,
  ErrorState,
  LoadingState,
} from "../../../components/ui/StateViews";
import { Screen } from "../../../components/ui/Screen";
import { colors, radius, spacing } from "../../../theme";
import { BadgeList } from "../components/BadgeList";
import { ChallengeCard } from "../components/ChallengeCard";
import { GamificationSummary } from "../components/GamificationSummary";
import { ProofLinkModal } from "../components/ProofLinkModal";
import {
  useCompleteChallenge,
  useDailyChallenges,
  useGamificationProfile,
} from "../hooks/useChallenges";
import type { DailyChallenge } from "../types/challenges";
import { isHttpUrl } from "../utils/format";

export function ChallengesScreen() {
  const daily = useDailyChallenges();
  const profile = useGamificationProfile();
  const completeChallenge = useCompleteChallenge();

  const [refreshing, setRefreshing] = useState(false);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [proofChallenge, setProofChallenge] = useState<DailyChallenge | null>(
    null,
  );
  const [proofUrl, setProofUrl] = useState("");
  const [proofError, setProofError] = useState<string | null>(null);

  const completionByChallenge = useMemo(
    () =>
      new Map(
        (profile.data?.completions ?? []).map((completion) => [
          completion.dailyChallengeId,
          completion,
        ]),
      ),
    [profile.data],
  );

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([daily.refetch(), profile.refetch()]);
    setRefreshing(false);
  };

  const reportError = (error: Error, fromProof: boolean) => {
    setCompletingId(null);
    if (fromProof) {
      setProofError(error.message);
      return;
    }
    Alert.alert("Could not complete challenge", error.message);
  };

  const complete = (challenge: DailyChallenge, proof?: string) => {
    setCompletingId(challenge.id);
    completeChallenge.mutate(
      {
        dailyChallengeId: challenge.id,
        proofUrl: proof,
      },
      {
        onSuccess: (result) => {
          setCompletingId(null);
          setProofChallenge(null);
          setProofUrl("");
          setProofError(null);
          Alert.alert(
            result.alreadyCompleted
              ? "Already completed"
              : "Challenge complete",
            result.alreadyCompleted
              ? "You already completed this challenge today."
              : `You earned ${result.pointsAwarded} points.`,
          );
        },
        onError: (error) => reportError(error, Boolean(proofChallenge)),
      },
    );
  };

  const openProof = (challenge: DailyChallenge) => {
    setProofChallenge(challenge);
    setProofUrl("");
    setProofError(null);
  };

  const closeProof = () => {
    if (completeChallenge.isPending) {
      return;
    }
    setProofChallenge(null);
    setProofUrl("");
    setProofError(null);
  };

  const submitProof = () => {
    if (!proofChallenge) {
      return;
    }

    const trimmed = proofUrl.trim();
    if (trimmed && !isHttpUrl(trimmed)) {
      setProofError("Enter a full http:// or https:// link.");
      return;
    }

    setProofError(null);
    complete(proofChallenge, trimmed || undefined);
  };

  if (daily.isPending && !daily.data) {
    return (
      <Screen>
        <LoadingState label="Loading today's challenges…" />
      </Screen>
    );
  }

  if (daily.isError && !daily.data) {
    return (
      <Screen>
        <ErrorState
          message="We could not load today's challenges. Check your connection and try again."
          onRetry={() => void daily.refetch()}
        />
      </Screen>
    );
  }

  const challenges = daily.data?.items ?? [];
  const points = profile.data?.points.totalPoints ?? 0;
  const streak = profile.data?.streak.currentStreak ?? 0;
  const longestStreak = profile.data?.streak.longestStreak ?? 0;
  const badges = profile.data?.badges ?? [];

  return (
    <Screen>
      <FlatList
        data={challenges}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void handleRefresh()}
            tintColor={colors.primary}
          />
        }
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.headline}>Daily challenges</Text>
            <Text style={styles.subtitle}>
              Small actions, shared with everyone. Complete one to earn points
              and build your streak.
            </Text>

            <GamificationSummary
              points={points}
              currentStreak={streak}
              longestStreak={longestStreak}
              badgeCount={badges.length}
            />

            {profile.isError && !profile.data ? (
              <View style={styles.inlineError}>
                <Text style={styles.inlineErrorText}>
                  Your points and badges could not be loaded.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Try loading your progress again"
                  onPress={() => void profile.refetch()}
                  style={({ pressed }) => [
                    styles.inlineRetry,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={styles.inlineRetryLabel}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            <BadgeList badges={badges} />

            <Text style={styles.sectionTitle}>Today</Text>
          </View>
        }
        renderItem={({ item }) => {
          const completion = completionByChallenge.get(item.id);
          const completed = completion?.status === "COMPLETED";

          return (
            <ChallengeCard
              challenge={item}
              completed={completed}
              proofUrl={completion?.proofUrl ?? null}
              busy={completingId === item.id}
              disabled={completeChallenge.isPending}
              onComplete={() => complete(item)}
              onAddProof={() => openProof(item)}
            />
          );
        }}
        ListEmptyComponent={
          daily.isPending ? (
            <ActivityIndicator color={colors.primary} />
          ) : (
            <EmptyState
              title="No challenges today"
              message="The daily selection will appear here once challenge templates are available."
            />
          )
        }
      />

      <ProofLinkModal
        visible={Boolean(proofChallenge)}
        challengeTitle={proofChallenge?.template.title ?? ""}
        value={proofUrl}
        error={proofError}
        submitting={completeChallenge.isPending}
        onChangeValue={(value) => {
          setProofUrl(value);
          if (proofError) {
            setProofError(null);
          }
        }}
        onCancel={closeProof}
        onSubmit={submitProof}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.md,
  },
  header: {
    gap: spacing.md,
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
  sectionTitle: {
    fontSize: 13,
    fontWeight: "800",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  inlineError: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
  },
  inlineErrorText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
    color: colors.textMuted,
  },
  inlineRetry: {
    minHeight: 32,
    justifyContent: "center",
  },
  inlineRetryLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
});
