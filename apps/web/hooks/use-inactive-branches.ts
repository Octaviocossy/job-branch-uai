import { useMemo } from "react";
import { useFollowups } from "@/hooks/use-followups";
import { usePermissions } from "@/hooks/use-permissions";
import { EResult, type FollowupUrgency } from "@/models";

/**
 * The urgency of each branch that has waited past the warning period, by branch id. The API decides both the
 * period and which branches the caller works on, so nobody is alerted about one they cannot act on.
 */
export const useInactiveBranches = (): Map<string, FollowupUrgency> => {
  const { can } = usePermissions();
  const { data } = useFollowups({ enabled: can("followup.list") });

  return useMemo(() => {
    const items = data?.type === EResult.SUCCESS ? data.value.items : [];

    return new Map(items.filter((item) => item.urgency !== "ok").map((item) => [item.ramaId, item.urgency]));
  }, [data]);
};
