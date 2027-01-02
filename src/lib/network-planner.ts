export type PlannerCustomerCount = {
  activeCustomerCount: number;
  existingNodeCount: number;
};

export type ExpansionScenario = {
  projectedCustomers: number;
  plannedNodes: number;
  capacityPerNode: number;
  projectedUtilizationPercent: number;
  remainingCapacity: number;
  recommendation: "adequate" | "watch" | "expand";
};

export function planNetworkExpansion(
  { activeCustomerCount, existingNodeCount }: PlannerCustomerCount,
  addedCustomers: number,
  addedNodes: number,
  capacityPerNode = 100,
  /** Sum of the existing devices' own limits, when they differ. */
  existingCapacity?: number,
): ExpansionScenario {
  const normalizedAddedCustomers = Math.max(
    0,
    Math.trunc(Number.isFinite(addedCustomers) ? addedCustomers : 0),
  );
  const normalizedAddedNodes = Math.max(
    0,
    Math.trunc(Number.isFinite(addedNodes) ? addedNodes : 0),
  );
  const normalizedExistingNodes = Math.max(0, Math.trunc(existingNodeCount));
  const normalizedActiveCustomers = Math.max(0, Math.trunc(activeCustomerCount));
  const normalizedCapacity = Math.max(1, Math.trunc(capacityPerNode));
  const projectedCustomers = normalizedActiveCustomers + normalizedAddedCustomers;
  const plannedNodes = normalizedExistingNodes + normalizedAddedNodes;
  const totalCapacity =
    (existingCapacity ?? normalizedExistingNodes * normalizedCapacity) +
    normalizedAddedNodes * normalizedCapacity;
  const projectedUtilizationPercent =
    totalCapacity > 0
      ? Math.round((projectedCustomers / totalCapacity) * 100)
      : projectedCustomers > 0
        ? 100
        : 0;
  const remainingCapacity = Math.max(totalCapacity - projectedCustomers, 0);

  const recommendation =
    projectedUtilizationPercent >= 90
      ? "expand"
      : projectedUtilizationPercent >= 70
        ? "watch"
        : "adequate";

  return {
    projectedCustomers,
    plannedNodes,
    capacityPerNode: normalizedCapacity,
    projectedUtilizationPercent,
    remainingCapacity,
    recommendation,
  };
}

/** Peak-hour demand against the internet uplink. */
export function planBandwidth(
  customers: number,
  packageMbps: number,
  peakOnlinePercent: number,
  uplinkMbps: number,
) {
  const safe = (n: number) => (Number.isFinite(n) && n > 0 ? n : 0);
  const demandMbps = Math.round(
    safe(customers) * safe(packageMbps) * (Math.min(safe(peakOnlinePercent), 100) / 100),
  );
  const utilizationPercent = safe(uplinkMbps) ? Math.round((demandMbps / uplinkMbps) * 100) : null;
  return { demandMbps, utilizationPercent };
}
