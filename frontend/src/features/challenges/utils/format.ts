/** Formats a challenge date without assuming the device timezone. */
export function formatChallengeDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return "Today";
  }

  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
}

export function formatPoints(value: number): string {
  return value.toLocaleString();
}
