import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { getGameByRoomKey } from "@/lib/content/games";
import { SITE_URL } from "@/lib/site";
import { readCard } from "@/lib/tournament-card";
import { formatOf } from "@/lib/tournaments";

const asset = (...path: string[]) => readFile(join(process.cwd(), "public", ...path));
const TONES = { blue: "#8fb4ff", pink: "#ff7dbb", yellow: "#ffc928", green: "#7fddb0" };
/** One file for each alphabet, so Igbo and Yoruba names keep their marks. */
const FONTS = ["latin", "latin-ext", "vietnamese"];

/** The picture people see when a tournament is shared in a group chat. */
export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  const card = await readCard((await params).code.toUpperCase());
  const game = card && getGameByRoomKey(card.game);
  if (!card || !game) return new Response("Not found", { status: 404 });

  const [fonts, art, logo] = await Promise.all([
    Promise.all(FONTS.map((subset) => asset("fonts", `lexend-${subset}-700-normal.woff`))),
    asset("art", "stickers", `${game.sticker}.svg`),
    asset("art", "logo.svg"),
  ]);
  const picture = (svg: Buffer) => `data:image/svg+xml;base64,${svg.toString("base64")}`;
  // Marks that can't be joined to their letter would be drawn beside it.
  const title = card.title.normalize("NFC").replace(/[\u0300-\u036f]/g, "");
  const size = title.length > 26 ? 60 : title.length > 15 ? 76 : 96;

  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", padding: 60, background: TONES[game.tone], color: "#171614", fontFamily: FONTS.join(", ") }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 680 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page */}
        <img src={picture(logo)} width={208} height={85} alt="" />
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: size, lineHeight: 1.05, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", marginTop: 20, fontSize: 34 }}>{`${card.custom ? "Our own quiz" : game.name}. ${formatOf(card.format).card}.`}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", alignSelf: "flex-start", padding: "16px 36px", borderRadius: 60, background: "#171614", color: "#ffffff", fontSize: 52 }}>
          <span style={{ fontSize: 30, marginRight: 20 }}>Code</span>
          <span style={{ letterSpacing: 6 }}>{card.code}</span>
        </div>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 350, height: 350, borderRadius: 175, background: "#bdf25a", transform: "rotate(-4deg)" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- drawn into a picture, not a page */}
          <img src={picture(art)} width={250} height={250} alt="" />
        </div>
        <div style={{ display: "flex", marginTop: 34, fontSize: 26 }}>{new URL(SITE_URL).host}</div>
      </div>
    </div>,
    {
      width: 1200, height: 630,
      fonts: fonts.map((data, i) => ({ name: FONTS[i], data, weight: 700 as const })),
      headers: { "cache-control": "public, max-age=86400" },
    },
  );
}
