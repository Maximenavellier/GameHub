import type { DailyCompletion, DuelRecord, PlayerProfile } from "./game";

/**
 * Interface d'abstraction de persistance.
 * Implémentée localement via localStorage en Phase 1,
 * prête à être remplacée ou synchronisée avec Supabase plus tard.
 */
export interface StorageSnapshot {
  profiles: { p1: PlayerProfile; p2: PlayerProfile };
  dailyCompletions: Record<string, DailyCompletion>;
  duelHistory: DuelRecord[];
}

export interface StorageAdapter {
  readonly name: string;
  load(): Promise<Partial<StorageSnapshot> | null>;
  save(snapshot: StorageSnapshot): Promise<void>;
}

/**
 * Contrat futur pour le multijoueur temps réel (Supabase Realtime ou PeerJS).
 * Non actif en Phase 1 mais garantit un découplage propre.
 */
export interface RealtimeSessionEvent {
  type: "player_joined" | "round_started" | "round_finished" | "rematch_requested";
  playerId: string;
  payload: unknown;
  timestamp: number;
}

export interface MultiplayerTransport {
  readonly provider: "local" | "supabase" | "peerjs";
  connect(roomCode: string): Promise<void>;
  disconnect(): Promise<void>;
  send(event: RealtimeSessionEvent): Promise<void>;
  subscribe(handler: (event: RealtimeSessionEvent) => void): () => void;
}
