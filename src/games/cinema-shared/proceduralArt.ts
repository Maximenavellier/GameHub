import { createPRNG } from "@/lib/seed";
import type { CinemaMovie } from "./types";

/**
 * Dessine une affiche cinématographique procédurale 35mm (sans texte spoiler)
 * sur un canvas donné. Utilisée comme fallback élégant quand aucune clé TMDB
 * n'est configurée ou si une image distante échoue.
 */
export function drawProceduralPoster(
  canvas: HTMLCanvasElement,
  movie: CinemaMovie
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const [bg, acc1, acc2] = movie.palette;
  const rng = createPRNG(`poster:${movie.id}`);

  // Fond principal
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Dégradé cinématographique directionnel sobre
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.55, acc2 + "44");
  grad.addColorStop(1, "#0B0C10");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Motif géométrique spécifique au film
  ctx.save();
  switch (movie.motif) {
    case "horizon": {
      // Disque solaire/planétaire + ligne d'horizon
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.42, w * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      ctx.fillStyle = acc2;
      ctx.fillRect(w * 0.12, h * 0.57, w * 0.76, 4);
      break;
    }
    case "monolith": {
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.28, w * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#08090C";
      ctx.fillRect(w * 0.36, h * 0.26, w * 0.28, h * 0.56);
      ctx.strokeStyle = acc2;
      ctx.lineWidth = 3;
      ctx.strokeRect(w * 0.36, h * 0.26, w * 0.28, h * 0.56);
      break;
    }
    case "spiral": {
      ctx.strokeStyle = acc1;
      ctx.lineWidth = 10;
      for (let i = 1; i <= 5; i++) {
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.48, i * (w * 0.085), 0, Math.PI * 1.65);
        ctx.stroke();
      }
      ctx.fillStyle = acc2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.48, w * 0.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "neon-rain": {
      for (let i = 0; i < 18; i++) {
        const x = rng() * w;
        const y = rng() * h * 0.7;
        const len = 30 + rng() * 90;
        ctx.fillStyle = i % 2 === 0 ? acc1 : acc2;
        ctx.fillRect(x, y, 4, len);
      }
      ctx.fillStyle = acc1;
      ctx.fillRect(w * 0.15, h * 0.72, w * 0.7, 14);
      break;
    }
    case "arch": {
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, w * 0.3, Math.PI, 0);
      ctx.lineTo(w * 0.8, h * 0.82);
      ctx.lineTo(w * 0.2, h * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.5, w * 0.16, Math.PI, 0);
      ctx.lineTo(w * 0.66, h * 0.82);
      ctx.lineTo(w * 0.34, h * 0.82);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "eye": {
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.46, w * 0.34, h * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = acc2;
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, w * 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#090A0D";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.46, w * 0.055, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case "ship": {
      ctx.fillStyle = acc2;
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.62);
      ctx.lineTo(w * 0.88, h * 0.62);
      ctx.lineTo(w * 0.72, h * 0.76);
      ctx.lineTo(w * 0.22, h * 0.76);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.moveTo(w * 0.48, h * 0.2);
      ctx.lineTo(w * 0.74, h * 0.58);
      ctx.lineTo(w * 0.48, h * 0.58);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "stairs": {
      ctx.fillStyle = acc1;
      for (let step = 0; step < 6; step++) {
        const sw = w * (0.28 + step * 0.1);
        const sh = h * 0.085;
        ctx.fillRect(
          w * 0.5 - sw / 2,
          h * 0.32 + step * sh,
          sw,
          sh - 4
        );
      }
      ctx.fillStyle = acc2;
      ctx.fillRect(w * 0.44, h * 0.14, w * 0.12, h * 0.18);
      break;
    }
    case "spotlight": {
      ctx.fillStyle = acc1 + "CC";
      ctx.beginPath();
      ctx.moveTo(w * 0.5, h * 0.08);
      ctx.lineTo(w * 0.86, h * 0.86);
      ctx.lineTo(w * 0.14, h * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#0B0C10";
      ctx.beginPath();
      ctx.arc(w * 0.5, h * 0.56, w * 0.08, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(w * 0.42, h * 0.65, w * 0.16, h * 0.22);
      break;
    }
    case "dune": {
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.arc(w * 0.72, h * 0.25, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = acc2;
      ctx.beginPath();
      ctx.moveTo(0, h * 0.65);
      ctx.quadraticCurveTo(w * 0.35, h * 0.44, w, h * 0.68);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = acc1 + "AA";
      ctx.beginPath();
      ctx.moveTo(0, h * 0.78);
      ctx.quadraticCurveTo(w * 0.62, h * 0.58, w, h * 0.82);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case "mask": {
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.48, w * 0.26, h * 0.24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0B0C10";
      ctx.beginPath();
      ctx.arc(w * 0.4, h * 0.45, w * 0.05, 0, Math.PI * 2);
      ctx.arc(w * 0.6, h * 0.45, w * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = acc2;
      ctx.fillRect(w * 0.43, h * 0.58, w * 0.14, 10);
      break;
    }
    case "city":
    default: {
      const cols = 7;
      for (let i = 0; i < cols; i++) {
        const bw = w / cols;
        const bh = h * (0.32 + rng() * 0.42);
        ctx.fillStyle = i % 2 === 0 ? acc2 : acc1;
        ctx.fillRect(i * bw + 4, h - bh, bw - 8, bh);
      }
      ctx.fillStyle = acc1;
      ctx.beginPath();
      ctx.arc(w * 0.28, h * 0.22, w * 0.12, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();

  // Cadre pellicule 35mm discret
  ctx.strokeStyle = "#E0B04B55";
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);
}

/**
 * Dessine une scène storyboard 16:9 distincte pour chacun des 6 plans (index 0..5)
 * de CinéFrame quand aucun backdrop TMDB n'est chargé.
 */
export function drawProceduralScene(
  canvas: HTMLCanvasElement,
  movie: CinemaMovie,
  sceneIndex: number
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  const [bg, acc1, acc2] = movie.palette;
  const rng = createPRNG(`scene:${movie.id}:${sceneIndex}`);

  // Fond cinéma 16:9
  const angleShift = (sceneIndex % 3) * 0.25;
  const grad = ctx.createLinearGradient(0, 0, w * (0.4 + angleShift), h);
  grad.addColorStop(0, bg);
  grad.addColorStop(0.6, sceneIndex % 2 === 0 ? acc2 + "66" : acc1 + "55");
  grad.addColorStop(1, "#0B0C10");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Composition visuelle différente pour chaque numéro de scène (1 à 6)
  ctx.save();
  if (sceneIndex === 0) {
    // Plan large d'ouverture : horizon + source lumineuse
    ctx.fillStyle = acc1;
    ctx.beginPath();
    ctx.arc(w * (0.25 + rng() * 0.5), h * 0.36, h * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#0D0E13";
    ctx.fillRect(0, h * 0.64, w, h * 0.36);
  } else if (sceneIndex === 1) {
    // Plan architectural / colonnes / couloir
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? acc1 + "AA" : "#0D0E13CC";
      ctx.fillRect(i * (w / 6) + 12, h * 0.12, w / 9, h * 0.76);
    }
  } else if (sceneIndex === 2) {
    // Contre-jour / faisceau diagonal
    ctx.fillStyle = acc1 + "BB";
    ctx.beginPath();
    ctx.moveTo(w * 0.1, 0);
    ctx.lineTo(w * 0.42, 0);
    ctx.lineTo(w * 0.88, h);
    ctx.lineTo(w * 0.45, h);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = acc2;
    ctx.beginPath();
    ctx.arc(w * 0.62, h * 0.58, h * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (sceneIndex === 3) {
    // Gros plan géométrique / cadre dans le cadre
    ctx.strokeStyle = acc1;
    ctx.lineWidth = 8;
    ctx.strokeRect(w * 0.18, h * 0.16, w * 0.64, h * 0.68);
    ctx.fillStyle = acc2 + "CC";
    ctx.beginPath();
    ctx.ellipse(w * 0.5, h * 0.5, w * 0.18, h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (sceneIndex === 4) {
    // Tension / lignes obliques & silhouette
    ctx.fillStyle = acc2 + "99";
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(w * 0.08 + i * (w * 0.18), h * (0.2 + rng() * 0.3), w * 0.1, h * 0.6);
    }
    ctx.fillStyle = acc1;
    ctx.fillRect(0, h * 0.72, w, 6);
  } else {
    // Climax : projecteur central puissant + silhouette
    const rad = ctx.createRadialGradient(w * 0.5, h * 0.48, 12, w * 0.5, h * 0.48, w * 0.42);
    rad.addColorStop(0, acc1);
    rad.addColorStop(0.55, acc2 + "88");
    rad.addColorStop(1, "transparent");
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#090A0E";
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.44, h * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(w * 0.44, h * 0.56, w * 0.12, h * 0.32);
  }
  ctx.restore();

  // Bandes cinémascope 2.39:1 haut & bas
  ctx.fillStyle = "#090A0D";
  ctx.fillRect(0, 0, w, h * 0.1);
  ctx.fillRect(0, h * 0.9, w, h * 0.1);
}
