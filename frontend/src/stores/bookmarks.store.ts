import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface BookmarksState {
  ids: string[];
  toggle: (id: string) => void;
}

/** Small client-only state. Server-side bookmarks will be added with authentication. */
export const useBookmarksStore = create<BookmarksState>()(
  persist(
    (set) => ({
      ids: [],
      toggle: (id) =>
        set((state) => ({
          ids: state.ids.includes(id)
            ? state.ids.filter((savedId) => savedId !== id)
            : [id, ...state.ids],
        })),
    }),
    {
      name: "econews:bookmarks",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
