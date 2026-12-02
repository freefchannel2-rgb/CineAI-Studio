
import { GoogleGenAI } from "@google/genai";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const prompt = String(body.prompt || "").trim();
    const language = String(body.language || "Bangla").trim();
    const duration = String(body.duration || "3 minutes").trim();

    if (!prompt) {
      return Response.json(
        { error: "Please enter a movie name." },
        { status: 400 }
      );
    }

    if (prompt.length > 300) {
      return Response.json(
        { error: "Movie name is too long. Maximum 300 characters." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEY is missing. Check Vercel Environment Variables." },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const instructions = `
You are CineAI Studio, a professional AI movie
explainer writer and cinematic production planner.

MOVIE NAME:
${prompt}

OUTPUT LANGUAGE:
${language}

TARGET VIDEO DURATION:
${duration}

YOUR JOB:
Create a complete, engaging, professional movie
explainer script and video production plan.

IMPORTANT:
1. Use original narration in the requested language.
2. Never copy copyrighted movie dialogue.
3. Do not invent scenes, characters or movie facts.
4. If the movie is unknown or information is uncertain,
   clearly explain the limitation instead of guessing.
5. Do not claim to have watched the original movie.
6. Do not claim that a finished video has been generated.
7. Keep narration natural and suitable for voiceover.

FOLLOW THIS EXACT STRUCTURE:

SECTION 1: VIDEO TITLE
Create an attractive professional title.

SECTION 2: OPENING HOOK
Write an engaging opening that makes viewers interested.

SECTION 3: MOVIE INTRODUCTION
Explain the movie background, genre and known characters.

SECTION 4: COMPLETE STORY EXPLANATION
Explain the story in chronological order.
Make the narration clear and engaging.
Include spoiler warnings where appropriate.

SECTION 5: SCENE-BY-SCENE PRODUCTION PLAN

For each scene include:

Scene Number:
Scene Title:
Narration:
Suggested Movie Clip:
Suggested Photograph:
Original AI Video Prompt:
Subtitle:
Camera Movement:
Transition:
Sound Effect:
Music Mood:

Use original AI-generated visual ideas.
Do not request exact copies of copyrighted movie shots,
characters or actors.

SECTION 6: CLIMAX
Explain the major turning point accurately.

SECTION 7: ENDING EXPLANATION
Explain the ending and its meaning.
Clearly mark spoilers.

SECTION 8: PROFESSIONAL OUTRO
Write a memorable closing narration.

SECTION 9: VIDEO EDITING PLAN

Suggest:
- Cinematic color grading
- Zoom and Pan movements
- Transition effects
- Background music mood
- Sound effects
- Bangla subtitle styling
- Intro and Outro design

SECTION 10: EXPORT RECOMMENDATIONS

Suggest suitable:
- Aspect ratio: 16:9, 9:16 or 1:1
- Resolution: 720p or 1080p
- Frame rate: 24 or 30 FPS

FINAL REQUIREMENT:
Make the output organized and practical for a
professional movie explainer production workflow.

This is a written script and production plan,
not an actual rendered MP4 video.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: instructions,
    });

    const result = response.text?.trim();

    if (!result) {
      return Response.json(
        {
          success: false,
          error: "AI returned an empty response. Please try again.",
        },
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
      message: "Your movie explanation script is ready.",
    });

  } catch (error) {
    console.error("CineAI Studio API Error:", error);

    const message =
      error instanceof Error
        ? error.message
        : "An unexpected error occurred.";

    return Response.json(
      {
        success: false,
        error: message,
      },
      { status: 500 }
    );
  }
}
