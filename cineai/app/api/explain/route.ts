
import { GoogleGenAI } from "@google/genai";

export const maxDuration = 60;

type Scene = {
  sceneNumber: number;
  title: string;
  durationSeconds: number;
  narration: string;
  originalClipSuggestion: string;
  photoSuggestion: string;
  aiVideoPrompt: string;
  subtitle: string;
  cameraMovement: string;
  transition: string;
  soundEffect: string;
  musicMood: string;
};

type MoviePlan = {
  title: string;
  hook: string;
  introduction: string;
  storySummary: string;
  scenes: Scene[];
  climax: string;
  ending: string;
  outro: string;
  editingPlan: string[];
};

function extractJSON(text: string): MoviePlan | null {
  try {
    const cleaned = text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .trim();

    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");

    if (start === -1 || end === -1) return null;

    return JSON.parse(cleaned.slice(start, end + 1)) as MoviePlan;
  } catch {
    return null;
  }
}

function createReadableResult(plan: MoviePlan): string {
  const sections = [
    `VIDEO TITLE\n${plan.title || ""}`,
    `OPENING HOOK\n${plan.hook || ""}`,
    `MOVIE INTRODUCTION\n${plan.introduction || ""}`,
    `STORY EXPLANATION\n${plan.storySummary || ""}`,
    `CLIMAX\n${plan.climax || ""}`,
    `ENDING EXPLANATION\n${plan.ending || ""}`,
    `OUTRO\n${plan.outro || ""}`,
    "SCENE-BY-SCENE PRODUCTION PLAN",
  ];

  for (const scene of plan.scenes || []) {
    sections.push(
      [
        `SCENE ${scene.sceneNumber}: ${scene.title}`,
        `Duration: ${scene.durationSeconds} seconds`,
        `Narration: ${scene.narration}`,
        `Original Clip Suggestion: ${scene.originalClipSuggestion}`,
        `Photo Suggestion: ${scene.photoSuggestion}`,
        `AI Video Prompt: ${scene.aiVideoPrompt}`,
        `Subtitle: ${scene.subtitle}`,
        `Camera Movement: ${scene.cameraMovement}`,
        `Transition: ${scene.transition}`,
        `Sound Effect: ${scene.soundEffect}`,
        `Music Mood: ${scene.musicMood}`,
      ].join("\n")
    );
  }

  sections.push(
    `EDITING PLAN\n${(plan.editingPlan || []).join("\n")}`
  );

  return sections.join("\n\n");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const prompt = String(body.prompt || "").trim();
    const language = String(body.language || "Bangla").trim();
    const duration = String(body.duration || "3 minutes").trim();

    if (!prompt) {
      return Response.json(
        { success: false, error: "Please enter a movie name." },
        { status: 400 }
      );
    }

    if (prompt.length > 300) {
      return Response.json(
        { success: false, error: "Movie name is too long." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          error: "GEMINI_API_KEY is missing. Check Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    const instructions = `
You are CineAI Studio, a professional movie explainer
writer and cinematic video production planner.

MOVIE NAME: ${prompt}
OUTPUT LANGUAGE: ${language}
TARGET VIDEO DURATION: ${duration}

Create a professional movie explainer production plan.

IMPORTANT ACCURACY RULES:
1. Do not invent movie facts, scenes, characters or events.
2. Do not claim you watched the original movie.
3. If details are uncertain, clearly say so.
4. Write original narration. Never copy movie dialogue.
5. Do not reproduce copyrighted movie shots exactly.
6. AI video prompts must describe original visuals,
   not exact copies of actors, characters or movie frames.
7. Original clip suggestions must tell the editor what
   kind of user-owned or legally authorized footage to use.
8. Never claim that video clips have already been created.
9. The output is a production plan, not a rendered video.

SCENE PLANNING:
Create approximately 6 to 12 scenes depending on duration.
Each scene should have a clear visual purpose.
The total scene durations should approximately match
the requested video duration.

For every scene provide:
- sceneNumber
- title
- durationSeconds
- narration
- originalClipSuggestion
- photoSuggestion
- aiVideoPrompt
- subtitle
- cameraMovement
- transition
- soundEffect
- musicMood

The AI video prompt must be detailed and usable by
a video generation service. Include subject, environment,
lighting, atmosphere, camera movement and visual style.

The originalClipSuggestion should describe a suitable
real movie clip that the user can upload if they own it
or have permission to use it.

Return ONLY valid JSON. No Markdown fences.
Use exactly this structure:

{
  "title": "Video title",
  "hook": "Opening narration",
  "introduction": "Movie introduction",
  "storySummary": "Accurate story explanation",
  "scenes": [
    {
      "sceneNumber": 1,
      "title": "Scene title",
      "durationSeconds": 8,
      "narration": "Voiceover narration",
      "originalClipSuggestion": "Suggested authorized original clip",
      "photoSuggestion": "Suggested photograph",
      "aiVideoPrompt": "Detailed original AI video prompt",
      "subtitle": "Subtitle text",
      "cameraMovement": "Camera movement",
      "transition": "Transition",
      "soundEffect": "Sound effect",
      "musicMood": "Music mood"
    }
  ],
  "climax": "Climax explanation",
  "ending": "Ending explanation with spoiler warning",
  "outro": "Closing narration",
  "editingPlan": [
    "Color grading suggestion",
    "Audio mixing suggestion",
    "Subtitle styling suggestion",
    "Transition and pacing suggestion",
    "Export recommendation"
  ]
}

All text must be in ${language}.
`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: instructions,
    });

    const rawResult = response.text?.trim();

    if (!rawResult) {
      return Response.json(
        {
          success: false,
          error: "AI returned an empty response. Please try again.",
        },
        { status: 502 }
      );
    }

    const plan = extractJSON(rawResult);

    if (!plan || !Array.isArray(plan.scenes)) {
      return Response.json(
        {
          success: false,
          error: "AI could not create a valid scene plan. Please try again.",
          details: "The response was not valid production-plan JSON.",
        },
        { status: 502 }
      );
    }

    const scenes = plan.scenes.map((scene, index) => ({
      sceneNumber: Number(scene.sceneNumber) || index + 1,
      title: String(scene.title || `Scene ${index + 1}`),
      durationSeconds: Math.max(
        1,
        Math.min(30, Number(scene.durationSeconds) || 8)
      ),
      narration: String(scene.narration || ""),
      originalClipSuggestion: String(scene.originalClipSuggestion || ""),
      photoSuggestion: String(scene.photoSuggestion || ""),
      aiVideoPrompt: String(scene.aiVideoPrompt || ""),
      subtitle: String(scene.subtitle || ""),
      cameraMovement: String(scene.cameraMovement || ""),
      transition: String(scene.transition || ""),
      soundEffect: String(scene.soundEffect || ""),
      musicMood: String(scene.musicMood || ""),
    }));

    const safePlan: MoviePlan = {
      title: String(plan.title || prompt),
      hook: String(plan.hook || ""),
      introduction: String(plan.introduction || ""),
      storySummary: String(plan.storySummary || ""),
      scenes,
      climax: String(plan.climax || ""),
      ending: String(plan.ending || ""),
      outro: String(plan.outro || ""),
      editingPlan: Array.isArray(plan.editingPlan)
        ? plan.editingPlan.map(String)
        : [],
    };

    const result = createReadableResult(safePlan);

    return Response.json({
      success: true,
      result,
      plan: safePlan,
      scenes,
      movie: prompt,
      language,
      duration,
      status: "scene_plan_ready",
      message: "Your movie explanation and scene production plan are ready.",
    });
  } catch (error) {
    console.error("CineAI Studio Explain API Error:", error);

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
