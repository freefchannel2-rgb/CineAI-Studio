
import { GoogleGenAI } from "@google/genai";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const prompt = String(body.prompt || "").trim();
    const language = String(body.language || "Bangla");
    const duration = String(body.duration || "3 minutes");

    if (!prompt) {
      return Response.json(
        { error: "Movie name is required." },
        { status: 400 }
      );
    }

    if (prompt.length > 300) {
      return Response.json(
        { error: "Movie name or prompt is too long." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEY is missing in Vercel." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const instructions = `
You are CineAI Studio, a professional movie
explainer script writer and cinematic video planner.

MOVIE:
${prompt}

LANGUAGE:
${language}

VIDEO LENGTH:
${duration}

Create a professional movie explainer script.

Include:

1. Attractive video title.
2. Opening hook.
3. Movie introduction.
4. Important characters.
5. Scene-by-scene explanation.
6. Narration for every scene.
7. Suggested authorized movie clips.
8. Original AI video generation prompts.
9. Suggested photographs.
10. Bangla subtitles.
11. Cinematic transitions.
12. Background music suggestions.
13. Sound effects.
14. Climax explanation.
15. Ending explanation with spoiler warning.
16. Professional outro.
17. Editing and aspect ratio suggestions.

IMPORTANT:
- Use original narration.
- Do not copy copyrighted dialogue.
- Do not invent movie facts.
- If information is uncertain, say so.
- Keep the explanation engaging.
- Do not claim that a video has already been created.
- This output is a script and production plan,
  not a finished video.
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: instructions,
    });

    const result = response.text?.trim();

    if (!result) {
      return Response.json(
        { error: "AI did not return a script." },
        { status: 502 }
      );
    }

    return Response.json({
      success: true,
      result,
      movie: prompt,
      language,
      duration,
      status: "script_ready",
      message: "Movie explanation script created successfully.",
    });

  } catch (error) {
    console.error("CineAI Movie Explain Error:", error);

    return Response.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : "Unexpected server error.",
      },
      { status: 500 }
    );
  }
}
