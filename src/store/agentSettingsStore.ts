import { useEffect } from 'react';
import { create } from 'zustand';

import { getAgentLocation, type AgentLocation } from '@/services/customers';
import { useSessionStore } from '@/store/sessionStore';

/** What the cash is being collected for */
export type CashCollectionKind = 'deposit' | 'loanCollection' | 'registration';

type AgentSettingsState = {
  location: AgentLocation | null;
  isLoading: boolean;
  loadedForAgent: string | null;
  fetchSettings: (agentId: string) => Promise<void>;
  clear: () => void;
};

export const useAgentSettingsStore = create<AgentSettingsState>((set) => ({
  location: null,
  isLoading: false,
  loadedForAgent: null,
  fetchSettings: async (agentId) => {
    set({ isLoading: true });
    try {
      const location = await getAgentLocation(agentId);
      set({ location, loadedForAgent: agentId });
    } catch {
      // Keep the last known settings if the request fails
    } finally {
      set({ isLoading: false });
    }
  },
  clear: () => set({ location: null, loadedForAgent: null }),
}));

const isCashless = (location: AgentLocation, kind: CashCollectionKind) =>
  kind === 'deposit'
    ? location.cashlessDeposit
    : kind === 'loanCollection'
      ? location.cashlessLoanCollection
      : location.cashlessRegistration;

/**
 * Whether the signed-in agent may collect cash for `kind`, from GetAgentLocation
 * (cashlessAgentDeposit / cashlessAgentLoanCollection / cashlessAgentRegistration).
 * Refreshes from the server each time a screen using it mounts.
 */
export function useCashCollection(kind: CashCollectionKind) {
  const agentId = useSessionStore((s) => s.agent?.id ?? '');
  const location = useAgentSettingsStore((s) => s.location);
  const isLoading = useAgentSettingsStore((s) => s.isLoading);
  const loadedForAgent = useAgentSettingsStore((s) => s.loadedForAgent);
  const fetchSettings = useAgentSettingsStore((s) => s.fetchSettings);

  useEffect(() => {
    if (agentId) fetchSettings(agentId);
  }, [agentId, fetchSettings]);

  // Ignore settings loaded for a different agent (e.g. after switching accounts)
  const current = loadedForAgent === agentId ? location : null;

  return {
    // Until the settings arrive, cash stays available (previous behaviour)
    cashEnabled: current ? !isCashless(current, kind) : true,
    isLoading: isLoading && !current,
    location: current,
  };
}
