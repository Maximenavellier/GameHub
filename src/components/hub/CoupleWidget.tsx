"use client";

import { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ListMusic,
  Pencil,
  Swords,
  Trophy,
  X,
} from "lucide-react";
import { GAME_CATEGORIES, type GameCategory } from "@/types/game";
import { AVATAR_OPTIONS, PLAYER_COLORS } from "@/lib/avatars";
import {
  selectCoupleScoreboard,
  useGameHubStore,
} from "@/store/useGameHubStore";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { TactileButton } from "@/components/ui/TactileButton";

export function CoupleWidget() {
  const profiles = useGameHubStore((s) => s.profiles);
  const duelHistory = useGameHubStore((s) => s.duelHistory);
  const updateProfile = useGameHubStore((s) => s.updateProfile);
  const hasHydrated = useGameHubStore((s) => s.hasHydrated);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<"p1" | "p2">("p1");

  const scoreboard = selectCoupleScoreboard(duelHistory);
  const p1 = profiles.p1;
  const p2 = profiles.p2;
  const activeEdit = profiles[editingPlayer];

  return (
    <>
      {/* Bandeau compact Score du Couple & Soirée (secondaire, propre, non envahissant) */}
      <section
        aria-label="Tableau du couple et mode soirée"
        className="flex flex-col justify-between gap-3 rounded-2xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] px-4 py-3 sm:flex-row sm:items-center sm:px-5"
      >
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <AvatarBadge avatar={p1.avatar} color={p1.color} size="sm" />
            <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
              {p1.name}
            </span>
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-sm font-bold text-[var(--ink-primary)]">
              {hasHydrated ? scoreboard.p1Wins : 0}
            </span>
          </div>

          <span className="font-mono text-xs font-semibold text-[var(--ink-secondary)]">
            vs
          </span>

          <div className="flex items-center gap-2">
            <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-sm font-bold text-[var(--ink-primary)]">
              {hasHydrated ? scoreboard.p2Wins : 0}
            </span>
            <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
              {p2.name}
            </span>
            <AvatarBadge avatar={p2.avatar} color={p2.color} size="sm" />
          </div>

          {hasHydrated && scoreboard.draws > 0 ? (
            <span className="text-xs text-[var(--ink-secondary)]">
              ({scoreboard.draws} égalité{scoreboard.draws > 1 ? "s" : ""})
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Pencil size={13} />
            <span>Profils &amp; stats</span>
          </button>

          <Link
            href="/soiree"
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 font-display text-xs font-semibold text-[var(--ink-primary)] shadow-[0_2px_0_0_var(--border-strong)] transition-transform hover:bg-[var(--bg-subtle)] active:translate-y-[1px]"
          >
            <ListMusic size={14} />
            <span>Soirée Playlist</span>
          </Link>
        </div>
      </section>

      {/* Modale Profils & Tableau des victoires par catégorie */}
      <AnimatePresence>
        {modalOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Profils et statistiques du couple"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.16 }}
              className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-2xl border-2 border-[var(--border-strong)] bg-[var(--bg-surface)] p-6 shadow-[0_8px_0_0_var(--border-strong)]"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Swords size={18} className="text-[var(--accent-primary)]" />
                  <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    Profils &amp; Score du Couple
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  aria-label="Fermer"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-[var(--border-soft)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink-primary)]"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Onglets J1 / J2 */}
              <div className="mt-5 grid grid-cols-2 gap-2">
                {(["p1", "p2"] as const).map((pid) => {
                  const prof = profiles[pid];
                  const selected = editingPlayer === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setEditingPlayer(pid)}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-2 p-2.5 text-left transition-colors ${
                        selected
                          ? "border-[var(--accent-primary)] bg-[color-mix(in_srgb,var(--accent-primary)_8%,var(--bg-surface))]"
                          : "border-[var(--border-soft)] bg-[var(--bg-subtle)]"
                      }`}
                    >
                      <AvatarBadge
                        avatar={prof.avatar}
                        color={prof.color}
                        size="sm"
                      />
                      <span className="truncate font-display text-sm font-bold text-[var(--ink-primary)]">
                        {prof.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Formulaire d'édition du profil sélectionné */}
              <div className="mt-4 space-y-4 rounded-xl border border-[var(--border-soft)] bg-[var(--bg-subtle)] p-4">
                <div>
                  <label
                    htmlFor="player-name-input"
                    className="block text-xs font-semibold text-[var(--ink-secondary)]"
                  >
                    Prénom ({editingPlayer === "p1" ? "Joueur 1" : "Joueur 2"})
                  </label>
                  <input
                    id="player-name-input"
                    type="text"
                    maxLength={20}
                    value={activeEdit.name}
                    onChange={(e) =>
                      updateProfile(editingPlayer, { name: e.target.value })
                    }
                    className="mt-1.5 w-full rounded-xl border-2 border-[var(--border-soft)] bg-[var(--bg-surface)] px-3 py-2 font-display text-sm font-semibold text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:outline-none"
                  />
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Couleur
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {PLAYER_COLORS.map((col) => {
                      const active = activeEdit.color === col.hex;
                      return (
                        <button
                          key={col.hex}
                          type="button"
                          aria-label={col.label}
                          onClick={() =>
                            updateProfile(editingPlayer, { color: col.hex })
                          }
                          className={`h-7 w-7 cursor-pointer rounded-lg border-2 transition-transform ${
                            active
                              ? "scale-110 border-[var(--ink-primary)]"
                              : "border-transparent hover:scale-105"
                          }`}
                          style={{ backgroundColor: col.hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[var(--ink-secondary)]">
                    Avatar
                  </p>
                  <div className="mt-2 grid grid-cols-6 gap-2">
                    {AVATAR_OPTIONS.map((opt) => {
                      const active = activeEdit.avatar === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          aria-label={opt.label}
                          onClick={() =>
                            updateProfile(editingPlayer, { avatar: opt.id })
                          }
                          className={`flex cursor-pointer items-center justify-center rounded-xl border-2 p-1.5 transition-colors ${
                            active
                              ? "border-[var(--accent-primary)] bg-[var(--bg-surface)]"
                              : "border-transparent hover:bg-[var(--bg-surface)]"
                          }`}
                        >
                          <AvatarBadge
                            avatar={opt.id}
                            color={active ? activeEdit.color : "#646A78"}
                            size="sm"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Victoires par catégorie */}
              <div className="mt-5">
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 font-display text-sm font-bold text-[var(--ink-primary)]">
                    <Trophy size={14} className="text-[var(--state-warning)]" />
                    <span>Victoires en Duel par catégorie</span>
                  </h3>
                  <span className="font-mono text-xs text-[var(--ink-secondary)]">
                    {scoreboard.totalDuels} duel
                    {scoreboard.totalDuels > 1 ? "s" : ""}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {(Object.keys(GAME_CATEGORIES) as GameCategory[]).map(
                    (catKey) => {
                      const row = scoreboard.byCategory[catKey];
                      return (
                        <div
                          key={catKey}
                          className="flex items-center justify-between rounded-lg border border-[var(--border-soft)] bg-[var(--bg-subtle)] px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-[var(--ink-primary)]">
                            {GAME_CATEGORIES[catKey].label}
                          </span>
                          <span className="font-mono font-semibold text-[var(--ink-primary)]">
                            {row.p1} — {row.p2}
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="mt-6">
                <TactileButton
                  onClick={() => setModalOpen(false)}
                  className="w-full"
                >
                  Enregistrer et fermer
                </TactileButton>
              </div>
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </>
  );
}
