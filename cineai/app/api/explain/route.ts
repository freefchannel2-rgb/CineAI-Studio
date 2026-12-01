
import { GoogleGenAI } from "@google/genai";

export async function POST(req: Request) {
  try {
    const { prompt, language = "Bangla", duration = "3 minutes" } =
      await req.json();

    if (!prompt || !prompt.trim()) {
      return Response.json(
        { error: "Movie name is required" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "Gemini API key is missing." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: `Explain the movie or story: ${prompt}.
Language: ${language}.
Length: approximately ${duration}.
Make the explanation engaging, clear, and easy to understand.
Avoid inventing movie facts. If unsure, say so.
Use original wording and do not reproduce copyrighted dialogue.`,
    });

    return Response.json({
      result: response.text,
    });

  } catch (error) {
    console.error("Movie explain error:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
      { status: 500 }
    );
  }
}
