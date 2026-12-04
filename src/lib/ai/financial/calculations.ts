export function computeSafePercentChange(
  currentPaise: bigint,
  previousPaise: bigint
): number | null {
  if (previousPaise === BigInt(0)) {
    return null;
  }

  // Scale by 1000 in BigInt to preserve 1 decimal place without float division of paise totals.
  const scaledTenths =
    ((currentPaise - previousPaise) * BigInt(1000)) / previousPaise;
  return Number(scaledTenths) / 10;
}

export function computePeriodDeltaSummary(
  currentPaise: bigint,
  previousPaise: bigint
): {
  deltaPaise: bigint;
  percentChange: number | null;
} {
  const deltaPaise = currentPaise - previousPaise;
  const percentChange = computeSafePercentChange(currentPaise, previousPaise);
  return { deltaPaise, percentChange };
}
