import { NextRequest, NextResponse } from "next/server";

const ALLOWED_SIZES = new Set(["w342", "w500", "w780", "w1280"]);
const PATH_REGEX = /^\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

/**
 * Proxy léger pour les images TMDB.
 * Permet au <canvas> de PixelPoster de lire les pixels (getImageData) sans erreur CORS.
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path");
  const size = searchParams.get("size") ?? "w500";

  if (!path || !PATH_REGEX.test(path) || !ALLOWED_SIZES.has(size)) {
    return NextResponse.json({ error: "Paramètres invalides" }, { status: 400 });
  }

  try {
    const upstream = await fetch(`https://image.tmdb.org/t/p/${size}${path}`, {
      next: { revalidate: 86400 },
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { error: "Image introuvable sur TMDB" },
        { status: upstream.status }
      );
    }

    const contentType = upstream.headers.get("content-type") ?? "image/jpeg";
    const buffer = await upstream.arrayBuffer();

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Erreur réseau TMDB" },
      { status: 502 }
    );
  }
}
