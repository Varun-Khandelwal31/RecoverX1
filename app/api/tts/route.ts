import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type AudioCacheEntry = {
  audioBase64: string;
  mimeType: string;
  createdAt: number;
};

const globalForTts = globalThis as unknown as {
  __recoverxTtsCache?: Map<string, AudioCacheEntry>;
};

function getTtsCache(): Map<string, AudioCacheEntry> {
  if (!globalForTts.__recoverxTtsCache) {
    globalForTts.__recoverxTtsCache = new Map();
  }
  return globalForTts.__recoverxTtsCache;
}

export async function GET() {
  const configured = Boolean(process.env.SARVAM_API_KEY?.trim());
  return NextResponse.json({
    configured,
    provider: configured ? "sarvam" : "webspeech",
    model: process.env.SARVAM_TTS_MODEL || "bulbul:v3",
  });
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.SARVAM_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { success: false, fallback: true, reason: "SARVAM_API_KEY not configured" },
        { status: 200 }
      );
    }

    const body = await req.json();
    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json({ success: false, error: "Missing text" }, { status: 400 });
    }

    const languageCode = String(body.language_code || "en-IN");
    const model = String(body.model || process.env.SARVAM_TTS_MODEL || "bulbul:v3");
    const speaker = body.speaker || process.env.SARVAM_TTS_SPEAKER || "ritu";
    const pace = typeof body.pace === "number" ? body.pace : 1.0;

    const cacheKey = `${model}:${languageCode}:${speaker}:${pace}:${text}`;
    const cache = getTtsCache();
    const cached = cache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        success: true,
        audioBase64: cached.audioBase64,
        mimeType: cached.mimeType,
        provider: "sarvam",
        cached: true,
      });
    }

    const callSarvam = async (includeSpeaker: boolean) => {
      const payload: Record<string, unknown> = {
        text: text.slice(0, 1200),
        language_code: languageCode,
        model,
        pace,
        speech_sample_rate: 22050,
      };
      if (includeSpeaker && speaker) {
        payload.speaker = speaker;
      }
      return fetch("https://api.sarvam.ai/text-to-speech", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-subscription-key": apiKey,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
    };

    let res = await callSarvam(true);
    if (!res.ok) {
      // Retry without explicit speaker in case model version uses a different default speaker
      res = await callSarvam(false);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      console.warn("Sarvam TTS API returned non-200:", res.status, errText);
      return NextResponse.json({
        success: false,
        fallback: true,
        reason: `Sarvam HTTP ${res.status}`,
      });
    }

    const data = await res.json();
    const audioBase64 = Array.isArray(data?.audios) ? data.audios[0] : null;
    if (!audioBase64) {
      return NextResponse.json({ success: false, fallback: true, reason: "Empty audio response" });
    }

    if (cache.size >= 150) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey) cache.delete(oldestKey);
    }
    cache.set(cacheKey, { audioBase64, mimeType: "audio/wav", createdAt: Date.now() });

    return NextResponse.json({
      success: true,
      audioBase64,
      mimeType: "audio/wav",
      provider: "sarvam",
    });
  } catch (error) {
    console.warn("POST /api/tts error:", error);
    return NextResponse.json({ success: false, fallback: true });
  }
}
