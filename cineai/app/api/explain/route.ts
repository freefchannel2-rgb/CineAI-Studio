
import { GoogleGenAI } from "@google/genai";

export const runtime = "nodejs";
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
You are CineAI Studio, a professional movie explainer
script writer and cinematic video planner.

MOVIE OR STORY:
${prompt}

LANGUAGE:
${language}

TARGET VIDEO LENGTH:
${duration}

YOUR TASK:
Create a professional movie explainer video script.

IMPORTANT RULES:
- Use original narration.
- Do not copy copyrighted dialogue.
- Do not invent movie facts or scenes.
- If movie details are uncertain, clearly say so.
- Keep the explanation engaging and easy to understand.
- Do not claim that you have watched or analyzed an uploaded movie.
- Do not claim that a video has already been rendered.

OUTPUT FORMAT:

1. VIDEO TITLE
Create an engaging title.

2. OPENING HOOK
Write an attention-grabbing opening narration.

3. MOVIE INTRODUCTION
Introduce the movie, setting and important characters
when these details are reliably known.

4. SCENE-BY-SCENE EXPLANATION
Divide the story into suitable scenes.

For every scene provide:
- Scene number
- Scene heading
- Bangla voiceover narration
- Suggested visual:
  Authorized movie clip, original AI-generated visual,
  or photograph.
- AI video generation prompt for an original visual.
- Subtitle text
- Suggested transition

5. CLIMAX
Explain the important turning point without inventing details.

6. ENDING
Explain the ending and its meaning.
Clearly mark spoilers.

7. OUTRO
Write a professional closing narration.

8. EDITING PLAN
Suggest:
- Background music mood
- Sound effects
- Zoom and pan movements
- Cinematic color style
- Subtitle style
- Suggested aspect ratio

Make the result useful for a real video editing workflow.

Remember:
This response is a script and production plan,
not a finished video file.
`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: instructions,
    });

    const result = response.text?.trim();

    if (!result) {
      return Response.json(
        { error: "AI did not return a script. Please try again." },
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
            : "An unexpected server error occurred.",
      },
      { status: 500 }
    );
  }
}
