import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { getAuthSession } from "@/app/lib/server/auth";

export const dynamic = "force-dynamic";

const MODEL_CANDIDATES = [
  process.env.GEMINI_MODEL || "gemini-2.5-flash",
  "gemini-3.8-flash",
  "gemini-2.5-pro",
];

async function generateWithFallback(
  genAI: GoogleGenerativeAI,
  input: string | Array<string | { inlineData: { data: string; mimeType: string } }>
): Promise<string> {
  let lastError: unknown = null;
  for (const modelName of MODEL_CANDIDATES) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(input);
      return result.response.text().trim();
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError || new Error("No Gemini model succeeded");
}

export async function POST(req: Request) {
  try {
    const session = getAuthSession();
    if (!session) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const apiKey =
      process.env.GEMINI_API_KEY ||
      process.env.NEXT_PUBLIC_GEMINI_API_KEY ||
      body.clientApiKey ||
      "";

    if (!apiKey) {
      return NextResponse.json({
        success: false,
        fallback: true,
        error: "Gemini API key not configured on server",
      });
    }

    const genAI = new GoogleGenerativeAI(String(apiKey).trim());

    if (body.action === "extract_report" && body.base64) {
      const rawText = (
        await generateWithFallback(genAI, [
          {
            inlineData: {
              data: body.base64,
              mimeType: body.mimeType || "application/pdf",
            },
          },
          `Extract all medical data from this surgical report. Return ONLY valid JSON, no markdown, no explanation:
{
  "surgeryType": string,
  "surgeryDate": "YYYY-MM-DD or null",
  "surgeonName": "string or null",
  "hospital": "string or null",
  "operatedSide": "LEFT|RIGHT|BILATERAL|null",
  "currentWeek": number,
  "prescribedExercises": [
    {"name": string, "targetAngle": number|null, "reps": number|null, "sets": number|null, "frequency": string}
  ],
  "allowedROM": {"min": number, "max": number},
  "weightBearing": string,
  "restrictions": [string],
  "redFlags": [string],
  "followUpDate": "YYYY-MM-DD or null",
  "notes": string
}`,
        ])
      )
        .replace(/```json|```/g, "")
        .trim();
      const parsed = JSON.parse(rawText);
      return NextResponse.json({ success: true, data: parsed });
    }

    if (body.prompt) {
      const text = await generateWithFallback(genAI, String(body.prompt));
      return NextResponse.json({ success: true, text });
    }

    return NextResponse.json({ success: false, error: "Invalid AI request" }, { status: 400 });
  } catch (error) {
    console.warn("AI route error:", error);
    return NextResponse.json({ success: false, fallback: true, error: "AI request failed" });
  }
}
