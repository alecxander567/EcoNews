import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type ThemeMode = "LIGHT" | "DARK" | "SYSTEM";

const MODE_ORDER: ThemeMode[] = ["SYSTEM", "LIGHT", "DARK"];

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void;
}

/**
 * Client-only appearance preference. It is persisted per device; the backend
 * `theme_preference` column is not written yet because no settings endpoint
 * exists.
 */
export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      mode: "SYSTEM",
      setMode: (mode) => set({ mode }),
      cycleMode: () => {
        const index = MODE_ORDER.indexOf(get().mode);
        set({ mode: MODE_ORDER[(index + 1) % MODE_ORDER.length] });
      },
    }),
    {
      name: "econews.theme",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
