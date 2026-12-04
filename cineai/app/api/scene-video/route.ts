
const MODEL = "agnes-video-2.5-flash";
const API_BASE = "https://apihub.agnes-ai.com";

async function readApiResponse(response: Response) {
  const raw = await response.text();

  try {
    return {
      data: JSON.parse(raw),
      parseError: null,
    };
  } catch {
    return {
      data: null,
      parseError: raw.slice(0, 1000),
    };
  }
}

function getErrorMessage(data: any, fallback: string) {
  const error = data?.error;

  if (typeof error === "string") return error;
  if (typeof error?.message === "string") return error.message;
  if (typeof data?.message === "string") return data.message;

  return fallback;
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          error: "AGNES_API_KEY is missing in Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    let body: any;

    try {
      body = await req.json();
    } catch {
      return Response.json(
        { success: false, error: "Invalid request JSON." },
        { status: 400 }
      );
    }

    const {
      movie = "Movie Explainer",
      scene,
      prompt,
      language = "Bangla",
    } = body ?? {};

    const scenePrompt =
      prompt ||
      scene?.aiVideoPrompt ||
      scene?.prompt ||
      scene?.description;

    if (
      typeof scenePrompt !== "string" ||
      !scenePrompt.trim()
    ) {
      return Response.json(
        {
          success: false,
          error: "Scene video prompt is required.",
        },
        { status: 400 }
      );
    }

    const sceneTitle = String(
      scene?.title || "Cinematic Scene"
    ).slice(0, 200);

    const videoPrompt = `
Create an original cinematic video for a movie explainer.

Movie topic: ${String(movie).slice(0, 200)}
Scene title: ${sceneTitle}
Language: ${String(language)}

Scene description:
${scenePrompt.trim().slice(0, 2500)}

Visual requirements:
- Create original visuals only.
- Do not recreate copyrighted movie footage.
- Do not imitate recognizable actors or copyrighted characters.
- Professional cinematic lighting and realistic environments.
- Dramatic atmosphere and smooth camera movement.
- 16:9 widescreen composition.
- No unwanted text, logos or watermarks.
`;

    const response = await fetch(`${API_BASE}/v1/videos`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: MODEL,
        prompt: videoPrompt,
        mode: "text",
        seconds: "5",
        size: "720P",
        aspect_ratio: "16:9",
        n: 1,
      }),
      cache: "no-store",
    });

    const { data, parseError } = await readApiResponse(response);

    if (parseError !== null) {
      return Response.json(
        {
          success: false,
          error: "Agnes API returned a non-JSON response.",
          upstream_status: response.status,
          details: parseError,
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          success: false,
          error: getErrorMessage(
            data,
            "AI video generation failed."
          ),
          upstream_status: response.status,
          details: data,
        },
        { status: response.status }
      );
    }

    const videoId =
      data?.video_id ||
      data?.id ||
      data?.task_id;

    if (!videoId) {
      return Response.json(
        {
          success: false,
          error: "Agnes API did not return a video ID.",
          details: data,
        },
        { status: 502 }
      );
    }

    return Response.json({
      success: true,
      video_id: videoId,
      status: data?.status || "processing",
      scene_title: sceneTitle,
      model: MODEL,
      message: "AI scene video generation started.",
    });
  } catch (error) {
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

export async function GET(req: Request) {
  try {
    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          error: "AGNES_API_KEY is missing in Vercel Environment Variables.",
        },
        { status: 500 }
      );
    }

    const { searchParams } = new URL(req.url);
    const videoId = searchParams.get("video_id");

    if (!videoId) {
      return Response.json(
        {
          success: false,
          error: "video_id is required.",
        },
        { status: 400 }
      );
    }

    const url =
      `${API_BASE}/agnesapi?video_id=${encodeURIComponent(videoId)}` +
      `&model_name=${encodeURIComponent(MODEL)}`;

    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    const { data, parseError } = await readApiResponse(response);

    if (parseError !== null) {
      return Response.json(
        {
          success: false,
          error: "Agnes status API returned a non-JSON response.",
          upstream_status: response.status,
          details: parseError,
        },
        { status: 502 }
      );
    }

    if (!response.ok) {
      return Response.json(
        {
          success: false,
          error: getErrorMessage(
            data,
            "Could not check video status."
          ),
          upstream_status: response.status,
          details: data,
        },
        { status: response.status }
      );
    }

    return Response.json({
      ...data,
      success: true,
      video_id: data?.video_id || videoId,
      status: data?.status || "processing",
      url: data?.url || data?.video_url || null,
    });
  } catch (error) {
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
