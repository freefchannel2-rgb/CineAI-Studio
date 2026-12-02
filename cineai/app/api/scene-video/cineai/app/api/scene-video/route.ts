
export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      movie = "Movie Explainer",
      scene,
      prompt,
      language = "Bangla",
    } = body;

    const scenePrompt =
      prompt ||
      scene?.aiVideoPrompt ||
      scene?.prompt ||
      scene?.description;

    if (!scenePrompt) {
      return Response.json(
        { error: "Scene video prompt is required." },
        { status: 400 }
      );
    }

    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "AGNES_API_KEY is missing in Vercel." },
        { status: 500 }
      );
    }

    const sceneTitle = scene?.title || "Cinematic Scene";

    const videoPrompt = `
Create an original cinematic video scene for a movie explainer.

Movie topic: ${String(movie).slice(0, 200)}
Scene title: ${String(sceneTitle).slice(0, 200)}
Narration language: ${language}

Scene description:
${String(scenePrompt).slice(0, 2500)}

Visual requirements:
- Create original visuals only.
- Do not recreate copyrighted movie footage.
- Do not imitate recognizable actors or copyrighted characters.
- Cinematic camera movement.
- Professional lighting and realistic environments.
- Detailed composition and dramatic atmosphere.
- 16:9 widescreen composition.
- No unwanted text, logos or watermarks.
`;

    const response = await fetch(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "agnes-video-2.5-flash",
          prompt: videoPrompt,
          mode: "text",
          seconds: "5",
          size: "720P",
          aspect_ratio: "16:9",
          n: 1,
        }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return Response.json(
        {
          success: false,
          error:
            data.error?.message ||
            data.message ||
            "AI scene video generation failed.",
        },
        { status: response.status }
      );
    }

    return Response.json({
      success: true,
      video_id: data.video_id || data.id,
      status: data.status || "processing",
      scene_title: sceneTitle,
      model: "agnes-video-2.5-flash",
      message: "AI scene video generation started.",
    });
  } catch (error) {
    return Response.json(
      {
        success: false,
        error:
          error instanceof Error
            ? error.message
            : String(error),
      },
      { status: 500 }
    );
  }
}

export async function GET(req: Request) {
  try {
    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "AGNES_API_KEY is missing." },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(req.url);
    const videoId = searchParams.get("video_id");

    if (!videoId) {
      return Response.json(
        { error: "video_id is required." },
        { status: 400 }
      );
    }

    const result = await fetch(
      `https://apihub.agnes-ai.com/agnesapi?video_id=${encodeURIComponent(
        videoId
      )}&model_name=agnes-video-2.5-flash`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        cache: "no-store",
      }
    );

    const data = await result.json();

    return Response.json(data, {
      status: result.status,
    });
  } catch (error) {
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
