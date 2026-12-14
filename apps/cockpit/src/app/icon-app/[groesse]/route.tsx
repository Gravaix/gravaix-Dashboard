import { ImageResponse } from "next/og";

// App-Symbol (goldenes „G“) in den Größen, die Home-Bildschirm und Mitteilungen brauchen.
const GROESSEN = new Set([96, 180, 192, 512]);

export async function GET(_: Request, { params }: { params: Promise<{ groesse: string }> }) {
  const n = Number((await params).groesse);
  if (!GROESSEN.has(n)) return new Response("Nicht gefunden", { status: 404 });
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#E2B35C" }}>
        <span style={{ fontSize: n * 0.58, fontWeight: 700, color: "#1c1c1e", lineHeight: 1 }}>G</span>
      </div>
    ),
    { width: n, height: n, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
