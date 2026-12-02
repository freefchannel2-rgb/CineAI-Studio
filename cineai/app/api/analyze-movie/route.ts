
import {
  GoogleGenAI,
  createPartFromUri,
  createUserContent,
} from "@google/genai";

export const maxDuration = 60;

export async function POST(req: Request) {
  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "GEMINI_API_KEY is missing in Vercel." },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const video = formData.get("video");
    const language = String(
      formData.get("language") || "Bangla"
    );

    if (!(video instanceof File)) {
      return Response.json(
        { error: "একটি ভিডিও ফাইল নির্বাচন করো।" },
        { status: 400 }
      );
    }

    if (!video.type.startsWith("video/")) {
      return Response.json(
        { error: "শুধু ভিডিও ফাইল আপলোড করা যাবে।" },
        { status: 400 }
      );
    }

    if (video.size > 4 * 1024 * 1024) {
      return Response.json(
        {
          error:
            "প্রাথমিক পরীক্ষার জন্য ৪ MB-এর ছোট ভিডিও ব্যবহার করো।",
        },
        { status: 413 }
      );
    }

    const ai = new GoogleGenAI({ apiKey });

    let uploaded = await ai.files.upload({
      file: video,
      config: {
        mimeType: video.type,
        displayName: video.name,
      },
    });

    if (!uploaded.name || !uploaded.uri) {
      throw new Error("Gemini ভিডিও ফাইল গ্রহণ করতে পারেনি।");
    }

    const uploadedName = uploaded.name;

    let attempts = 0;

    while (
      String(uploaded.state) !== "ACTIVE" &&
      attempts < 10
    ) {
      if (String(uploaded.state) === "FAILED") {
        throw new Error("Gemini ভিডিও প্রসেস করতে পারেনি।");
      }

      await new Promise((resolve) =>
        setTimeout(resolve, 4000)
      );

      uploaded = await ai.files.get({
        name: uploadedName,
      });

      attempts++;
    }

    if (String(uploaded.state) !== "ACTIVE") {
      return Response.json(
        {
          error:
            "ভিডিও প্রসেস হতে বেশি সময় লাগছে। পরে আবার চেষ্টা করো।",
        },
        { status: 504 }
      );
    }

    const uploadedUri = uploaded.uri;

    if (!uploadedUri) {
      throw new Error("ভিডিওর URI পাওয়া যায়নি।");
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: createUserContent([
        createPartFromUri(
          uploadedUri,
          uploaded.mimeType || video.type
        ),
        `
Analyze this uploaded video carefully.

Write the complete analysis in ${language}.

Include:

1. Video title and overall summary.
2. Scene-by-scene breakdown in chronological order.
3. Approximate timestamps for important scenes.
4. Main visible people, objects and environments.
5. Important actions and events.
6. Emotional tone and atmosphere.
7. Professional movie-explainer narration.
8. Subtitle text for each scene.
9. Suggested cinematic camera movements.
10. Suggested transitions and sound effects.
11. Background music suggestions.
12. Original AI video prompts for extra visuals.
13. Professional editing sequence.

Important:
- Describe only what is visible or supported by the video.
- Do not invent dialogue or events.
- Clearly mark uncertain details.
- Use original narration.
- Do not reproduce copyrighted dialogue.
- Make the result suitable for a YouTube explainer.
`,
      ]),
    });

    const result = response.text || "";

    if (!result.trim()) {
      throw new Error("AI কোনো বিশ্লেষণ তৈরি করতে পারেনি।");
    }

    return Response.json({
      success: true,
      status: "analysis_complete",
      result,
      fileName: video.name,
      language,
      message: "ভিডিও বিশ্লেষণ সম্পন্ন হয়েছে।",
    });
  } catch (error) {
    console.error("Movie analysis error:", error);

    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "ভিডিও বিশ্লেষণে সমস্যা হয়েছে।",
      },
      { status: 500 }
    );
  }
}
