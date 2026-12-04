import {
  GoogleGenAI,
  createPartFromUri,
  createUserContent,
} from "@google/genai";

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

function extractPlan(raw: string): { scenes: Scene[]; result: string } {
  const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("AI ভিডিওর জন্য বৈধ Scene Plan তৈরি করতে পারেনি। আবার চেষ্টা করো।");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed.scenes) || parsed.scenes.length === 0) {
    throw new Error("ভিডিও বিশ্লেষণ হয়েছে, কিন্তু কোনো Scene Plan পাওয়া যায়নি।");
  }

  const scenes: Scene[] = parsed.scenes.map((scene: any, index: number) => ({
    sceneNumber: Number(scene.sceneNumber) || index + 1,
    title: String(scene.title || `Scene ${index + 1}`),
    durationSeconds: Math.max(1, Math.min(30, Number(scene.durationSeconds) || 8)),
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

  const sections = [
    `VIDEO TITLE\n${String(parsed.title || "Uploaded Video Explainer")}`,
    `VIDEO SUMMARY\n${String(parsed.summary || "")}`,
    `OPENING HOOK\n${String(parsed.hook || "")}`,
    ...scenes.map((scene) => [
      `SCENE ${scene.sceneNumber}: ${scene.title}`,
      `Duration: ${scene.durationSeconds}s`,
      `Narration: ${scene.narration}`,
      `Subtitle: ${scene.subtitle}`,
      `AI Video Prompt: ${scene.aiVideoPrompt}`,
      `Camera: ${scene.cameraMovement}`,
      `Transition: ${scene.transition}`,
      `Sound: ${scene.soundEffect}`,
      `Music: ${scene.musicMood}`,
    ].join("\n")),
    `OUTRO\n${String(parsed.outro || "")}`,
  ];

  return { scenes, result: sections.join("\n\n") };
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return Response.json(
        { success: false, error: "GEMINI_API_KEY is missing in Vercel." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const video = formData.get("video");
    const language = String(formData.get("language") || "Bangla");

    if (!(video instanceof File)) {
      return Response.json({ success: false, error: "একটি ভিডিও ফাইল নির্বাচন করো।" }, { status: 400 });
    }
    if (!video.type.startsWith("video/")) {
      return Response.json({ success: false, error: "শুধু ভিডিও ফাইল আপলোড করা যাবে।" }, { status: 400 });
    }
    // Keep within the serverless request-body limit on the free deployment.
    if (video.size > 4 * 1024 * 1024) {
      return Response.json(
        { success: false, error: "বর্তমান ফ্রি সার্ভার সীমার জন্য সর্বোচ্চ ৪ MB ভিডিও ব্যবহার করো।" },
        { status: 413 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });
    let uploaded = await ai.files.upload({
      file: video,
      config: { mimeType: video.type, displayName: video.name },
    });

    if (!uploaded.name || !uploaded.uri) {
      throw new Error("Gemini ভিডিও ফাইল গ্রহণ করতে পারেনি।");
    }

    const uploadedName = uploaded.name;
    let attempts = 0;
    while (String(uploaded.state) !== "ACTIVE" && attempts < 12) {
      if (String(uploaded.state) === "FAILED") {
        throw new Error("Gemini ভিডিও প্রসেস করতে পারেনি।");
      }
      await new Promise((resolve) => setTimeout(resolve, 4000));
      uploaded = await ai.files.get({ name: uploadedName });
      attempts++;
    }

    if (String(uploaded.state) !== "ACTIVE" || !uploaded.uri) {
      return Response.json(
        { success: false, error: "ভিডিও প্রসেস হতে বেশি সময় লাগছে। পরে আবার চেষ্টা করো।" },
        { status: 504 }
      );
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: createUserContent([
        createPartFromUri(uploaded.uri, uploaded.mimeType || video.type),
        `Analyze only the content visible or audible in this uploaded video.
Write all output in ${language}. Do not invent scenes, people, dialogue, or facts.
Create a concise but useful YouTube explainer plan with 4 to 8 chronological scenes.
For every scene provide sceneNumber, title, durationSeconds, narration, originalClipSuggestion,
photoSuggestion, aiVideoPrompt, subtitle, cameraMovement, transition, soundEffect, musicMood.
The aiVideoPrompt must describe original supplementary visuals, not copied frames.
Return ONLY valid JSON with this exact shape:
{
 "title":"Video title",
 "summary":"Accurate summary",
 "hook":"Opening narration",
 "scenes":[
  {"sceneNumber":1,"title":"Scene title","durationSeconds":8,"narration":"Original narration","originalClipSuggestion":"Suggested relevant footage","photoSuggestion":"Photo idea","aiVideoPrompt":"Original cinematic visual prompt","subtitle":"Subtitle","cameraMovement":"Camera movement","transition":"Transition","soundEffect":"Sound effect","musicMood":"Music mood"}
 ],
 "outro":"Closing narration"
}`,
      ]),
    });

    const raw = response.text?.trim();
    if (!raw) throw new Error("AI কোনো বিশ্লেষণ তৈরি করতে পারেনি।");

    const plan = extractPlan(raw);
    return Response.json({
      success: true,
      status: "analysis_complete",
      result: plan.result,
      scenes: plan.scenes,
      fileName: video.name,
      language,
      message: `ভিডিও বিশ্লেষণ সম্পন্ন হয়েছে। ${plan.scenes.length}টি Scene তৈরি হয়েছে।`,
    });
  } catch (error) {
    console.error("Movie analysis error:", error);
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "ভিডিও বিশ্লেষণে সমস্যা হয়েছে।",
      },
      { status: 500 }
    );
  }
}
