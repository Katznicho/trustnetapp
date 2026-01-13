import { create } from 'zustand';

import { getAgentAppVersion } from '@/services/customers';
import { areVersionsEqual, getAppVersion } from '@/utils/version';

type VersionState = {
  latestVersion: string | null;
  appURL: string | null;
  isChecking: boolean;
  isUpdateRequired: boolean;
  checkVersion: () => Promise<void>;
  clearVersionCheck: () => void;
};

export const useVersionStore = create<VersionState>((set, get) => ({
  latestVersion: null,
  appURL: null,
  isChecking: false,
  isUpdateRequired: false,
  checkVersion: async () => {
    set({ isChecking: true });
    try {
      const versionData = await getAgentAppVersion();
      const currentVersion = getAppVersion();
      const updateRequired = !areVersionsEqual(versionData.version, currentVersion);
      
      set({
        latestVersion: versionData.version,
        appURL: versionData.appURL,
        isUpdateRequired: updateRequired,
        isChecking: false,
      });
    } catch (error: any) {
      // If version check fails, assume update is not required (allow app to work)
      // This prevents blocking users if the server is unreachable
      set({
        isChecking: false,
        isUpdateRequired: false,
      });
    }
  },
  clearVersionCheck: () => {
    set({
      latestVersion: null,
      appURL: null,
      isUpdateRequired: false,
      isChecking: false,
    });
  },
}));

