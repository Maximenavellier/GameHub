import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getGameById } from "@/games/registry";
import { PlayShell } from "@/components/play/PlayShell";

interface PlayPageProps {
  params: Promise<{ gameId: string }>;
}

export default async function PlayPage({ params }: PlayPageProps) {
  const { gameId } = await params;
  const game = getGameById(gameId);

  if (!game || game.config.status !== "active" || !game.Component) {
    notFound();
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-dvh items-center justify-center bg-[var(--bg-canvas)] font-mono text-sm text-[var(--ink-secondary)]">
          Chargement de la manche...
        </div>
      }
    >
      <PlayShell game={game} />
    </Suspense>
  );
}
