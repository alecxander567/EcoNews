import { Screen } from "../../../components/ui/Screen";
import { EmptyState } from "../../../components/ui/StateViews";

export function CommunitiesScreen() {
  return (
    <Screen>
      <EmptyState
        icon="🌱"
        title="Communities are coming"
        message="Soon you will be able to join local and topic-based groups, share posts, and take on challenges together."
      />
    </Screen>
  );
}
