import type { StorageAdapter, StorageSnapshot } from "@/types/sync";

const STORAGE_KEY = "gamehub-sync-snapshot-v1";

/**
 * Implémentation locale par défaut (localStorage).
 * Pour brancher Supabase plus tard, il suffit d'implémenter StorageAdapter
 * et de l'injecter ici sans modifier les composants UI.
 */
export const localStorageAdapter: StorageAdapter = {
  name: "localStorage",
  async load(): Promise<Partial<StorageSnapshot> | null> {
    if (typeof window === "undefined") return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Partial<StorageSnapshot>) : null;
    } catch {
      return null;
    }
  },
  async save(snapshot: StorageSnapshot): Promise<void> {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Quota dépassé ou navigation privée : échec silencieux
    }
  },
};
