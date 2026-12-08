import { create } from "zustand";

interface ServerWakeState {
  waking: boolean;
  begin: () => void;
  end: () => void;
}

/**
 * Global client state for the "getting things ready" overlay. It is set while a
 * suspended API instance is being woken, so any screen can show the same screen.
 */
export const useServerWakeStore = create<ServerWakeState>((set) => ({
  waking: false,
  begin: () => set({ waking: true }),
  end: () => set({ waking: false }),
}));
