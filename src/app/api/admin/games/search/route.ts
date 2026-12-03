import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

export interface ExternalGameResult {
  id: string;
  externalId: string;
  title: string;
  genre: string | null;
  maxPlayers: number;
  coverUrl: string | null;
  source: "RAWG_PS" | "STEAM";
}

function inferMaxPlayersFromTags(tags: string[], genres: string[]): number {
  const hay = [...tags, ...genres].join(" ").toLowerCase();
  if (
    hay.includes("4-player") ||
    hay.includes("4 players") ||
    hay.includes("sports") ||
    hay.includes("racing") ||
    hay.includes("party") ||
    hay.includes("local multiplayer")
  ) {
    return 4;
  }
  if (
    hay.includes("multiplayer") ||
    hay.includes("co-op") ||
    hay.includes("coop") ||
    hay.includes("fighting") ||
    hay.includes("split screen") ||
    hay.includes("pvp")
  ) {
    return 2;
  }
  return 1;
}

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user || session.user.role !== "ADMIN") {
    return NextResponse.json({ error: "FORBIDDEN" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const steamId = (searchParams.get("steamId") ?? "").trim();

  // Mode detail untuk mengisi 3 genre & maxPlayers saat memilih hasil Steam fallback
  if (steamId && /^\d+$/.test(steamId)) {
    try {
      const res = await fetch(
        `https://store.steampowered.com/api/appdetails?appids=${steamId}&l=english`,
        { signal: AbortSignal.timeout(5000) },
      );
      if (res.ok) {
        const json = (await res.json()) as Record<
          string,
          {
            success?: boolean;
            data?: {
              genres?: Array<{ description: string }>;
              categories?: Array<{ description: string }>;
              header_image?: string;
            };
          }
        >;
        const detail = json[steamId]?.data;
        if (detail) {
          const genres = (detail.genres ?? []).map((g) => g.description);
          const cats = (detail.categories ?? []).map((c) => c.description);
          // Gabungkan hingga 3 genre (lengkapi dengan kategori jika genre < 3)
          const merged = [...genres, ...cats.filter((c) => /single-player|multi-player|co-op|pvp/i.test(c))];
          const uniqueTop3 = Array.from(new Set(merged)).slice(0, 3);
          return NextResponse.json(
            {
              genre: uniqueTop3.join(", ") || null,
              maxPlayers: inferMaxPlayersFromTags(cats, genres),
              coverUrl: detail.header_image ?? null,
            },
            { status: 200 },
          );
        }
      }
    } catch {
      // Abaikan error jaringan
    }
    return NextResponse.json({ genre: null, maxPlayers: 2, coverUrl: null }, { status: 200 });
  }

  if (q.length < 2) {
    return NextResponse.json({ items: [] as ExternalGameResult[], provider: "NONE" }, { status: 200 });
  }

  const rawgKey = process.env.RAWG_API_KEY?.trim();

  // 1) RAWG API — Katalog resmi PlayStation 4 (18) & PlayStation 5 (187) termasuk game terbaru seperti GTA VI
  if (rawgKey) {
    try {
      const url = new URL("https://api.rawg.io/api/games");
      url.searchParams.set("key", rawgKey);
      url.searchParams.set("search", q);
      url.searchParams.set("platforms", "18,187");
      url.searchParams.set("page_size", "8");

      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(6000) });
      if (res.ok) {
        const json = (await res.json()) as {
          results?: Array<{
            id: number;
            name: string;
            background_image?: string | null;
            genres?: Array<{ name: string }>;
            tags?: Array<{ name: string }>;
          }>;
        };
        const items: ExternalGameResult[] = (json.results ?? []).map((g) => {
          const genreNames = (g.genres ?? []).map((x) => x.name);
          const tagNames = (g.tags ?? []).map((x) => x.name);
          // Ambil minimal 3 label genre (dari genres + tag relevan jika genres < 3)
          const combined = Array.from(
            new Set([
              ...genreNames,
              ...tagNames.filter((t) =>
                /open world|singleplayer|multiplayer|co-op|story rich|third-person|first-person|competitive|football|fighting/i.test(
                  t,
                ),
              ),
            ]),
          ).slice(0, 3);

          return {
            id: `rawg-${g.id}`,
            externalId: String(g.id),
            title: g.name,
            genre: combined.join(", ") || null,
            maxPlayers: inferMaxPlayersFromTags(tagNames, genreNames),
            coverUrl: g.background_image ?? null,
            source: "RAWG_PS",
          };
        });
        return NextResponse.json({ items, provider: "RAWG_PS" }, { status: 200 });
      }
    } catch {
      // Lanjut fallback ke Steam
    }
  }

  // 2) Fallback zero-key: Steam Store Search API
  try {
    const url = new URL("https://store.steampowered.com/api/storesearch/");
    url.searchParams.set("term", q);
    url.searchParams.set("l", "english");
    url.searchParams.set("cc", "US");

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(6000) });
    if (res.ok) {
      const json = (await res.json()) as {
        items?: Array<{ id: number; name: string; tiny_image?: string }>;
      };
      const items: ExternalGameResult[] = (json.items ?? []).slice(0, 8).map((g) => ({
        id: `steam-${g.id}`,
        externalId: String(g.id),
        title: g.name,
        genre: null,
        maxPlayers: 2,
        coverUrl: g.tiny_image ?? null,
        source: "STEAM",
      }));
      return NextResponse.json({ items, provider: "STEAM" }, { status: 200 });
    }
  } catch {
    // Offline fallback
  }

  return NextResponse.json({ items: [] as ExternalGameResult[], provider: "OFFLINE" }, { status: 200 });
}
