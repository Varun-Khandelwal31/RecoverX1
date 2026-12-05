import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type CachedEntry = { data: unknown; expiresAt: number };
const cache = new Map<string, CachedEntry>();

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode"); // geocode | reverse | nearby

    if (mode === "geocode") {
      const q = (searchParams.get("q") || "").trim();
      if (!q) return NextResponse.json({ success: false, error: "Missing query" }, { status: 400 });

      const key = `geo:${q.toLowerCase()}`;
      const hit = cache.get(key);
      if (hit && hit.expiresAt > Date.now()) {
        return NextResponse.json({ success: true, result: hit.data });
      }

      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&limit=1`;
      const res = await fetch(url, {
        headers: {
          "Accept-Language": "en",
          "User-Agent": "RecoverX-Clinical-Rehab/1.0",
        },
        signal: AbortSignal.timeout(5000),
      });
      const data = await res.json();
      const result = data?.[0]
        ? { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon), displayName: data[0].display_name }
        : null;
      cache.set(key, { data: result, expiresAt: Date.now() + 3600_000 });
      return NextResponse.json({ success: Boolean(result), result });
    }

    if (mode === "reverse") {
      const lat = searchParams.get("lat");
      const lng = searchParams.get("lng");
      if (!lat || !lng) {
        return NextResponse.json({ success: false, error: "Missing coordinates" }, { status: 400 });
      }

      const key = `rev:${Number(lat).toFixed(2)},${Number(lng).toFixed(2)}`;
      const hit = cache.get(key);
      if (hit && hit.expiresAt > Date.now()) {
        return NextResponse.json({ success: true, result: hit.data });
      }

      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&format=json`,
        {
          headers: {
            "Accept-Language": "en",
            "User-Agent": "RecoverX-Clinical-Rehab/1.0",
          },
          signal: AbortSignal.timeout(5000),
        }
      );
      const data = await res.json();
      const city =
        data.address?.city ||
        data.address?.town ||
        data.address?.village ||
        data.address?.county ||
        "";
      const state = data.address?.state || "";
      const result = { city, state, label: [city, state].filter(Boolean).join(", ") };
      cache.set(key, { data: result, expiresAt: Date.now() + 3600_000 });
      return NextResponse.json({ success: true, result });
    }

    if (mode === "nearby") {
      const lat = Number(searchParams.get("lat"));
      const lng = Number(searchParams.get("lng"));
      const radiusKm = Number(searchParams.get("radiusKm")) || 35;
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        return NextResponse.json({ success: false, error: "Invalid lat/lng" }, { status: 400 });
      }

      const key = `near:${lat.toFixed(2)},${lng.toFixed(2)},${radiusKm}`;
      const hit = cache.get(key);
      if (hit && hit.expiresAt > Date.now()) {
        return NextResponse.json({ success: true, elements: hit.data });
      }

      const delta = radiusKm / 111;
      const bbox = `${lat - delta},${lng - delta},${lat + delta},${lng + delta}`;
      const query = `[out:json][timeout:4];(node["healthcare"~"physiotherapist|doctor|clinic|hospital"](${bbox});node["amenity"~"clinic|hospital"](${bbox}););out body 25;`;

      const res = await fetch("https://overpass.kumi.systems/api/interpreter", {
        method: "POST",
        body: `data=${encodeURIComponent(query)}`,
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": "RecoverX-Clinical-Rehab/1.0",
        },
        signal: AbortSignal.timeout(5000),
      });

      if (!res.ok) {
        return NextResponse.json({ success: false, elements: [] });
      }

      const json = await res.json();
      const elements = json.elements ?? [];
      cache.set(key, { data: elements, expiresAt: Date.now() + 1800_000 });
      return NextResponse.json({ success: true, elements });
    }

    return NextResponse.json({ success: false, error: "Unsupported mode" }, { status: 400 });
  } catch (error) {
    console.warn("Places proxy error:", error);
    return NextResponse.json({ success: false, elements: [], result: null });
  }
}
