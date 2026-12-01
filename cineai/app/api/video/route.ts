
import { GoogleGenAI } from "@google/genai";

export async function POST(req: Request) {
  try {
    const { movie, explanation, language = "Bangla" } =
      await req.json();

    if (!movie || !explanation) {
      return Response.json(
        { error: "Movie and explanation are required." },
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
      model: "gemini-3.5-flash-lite",
      contents: `
Create a detailed movie explainer video production plan.

Movie: ${movie}
Language: ${language}
Movie explanation: ${explanation}

Create:
1. A complete narration script.
2. A sequence of 8 cinematic scenes.
3. For each scene, provide a visual description.
4. Provide an original AI video prompt for each scene.
5. Suggest legally licensed stock footage where appropriate.
6. Add subtitle text for every scene.

Do not claim copyrighted movie clips are copyright-free.
Use original scene descriptions, not copied movie footage.

Return the result in clear structured JSON.
`,
    });

    return Response.json({
      success: true,
      plan: response.text,
    });

  } catch (error) {
    console.error("Video plan error:", error);

    return Response.json(
      {
        error: error instanceof Error
          ? error.message
          : String(error),
      },
      { status: 500 }
    );
  }
}
