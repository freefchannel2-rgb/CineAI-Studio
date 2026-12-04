
const MODEL = "agnes-video-2.5-flash";
const API_BASE = "https://apihub.agnes-ai.com";

const RETRY_DELAYS = [8000, 20000];

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function readResponse(response: Response) {
  const raw = await response.text();

  try {
    return JSON.parse(raw);
  } catch {
    return {
      message: raw.slice(0, 1000),
    };
  }
}

function isQueueFull(status: number, data: any) {
  const message = JSON.stringify(data).toLowerCase();

  return (
    status === 503 &&
    (
      message.includes("queue_full") ||
      message.includes("queue is full") ||
      message.includes("query is full") ||
      message.includes("temporarily unavailable")
    )
  );
}

function getError(data: any) {
  if (typeof data?.error === "string") return data.error;
  if (typeof data?.error?.message === "string") {
    return data.error.message;
  }
  if (typeof data?.message === "string") {
    return data.message;
  }

  return "AI video generation failed.";
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null);

    if (!body) {
      return Response.json(
        { success: false, error: "Invalid request JSON." },
        { status: 400 }
      );
    }

    const {
      movie,
      explanation,
      language = "Bangla",
    } = body;

    if (!movie || !explanation) {
      return Response.json(
        {
          success: false,
          error: "Movie and explanation are required.",
        },
        { status: 400 }
      );
    }

    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        {
          success: false,
          error: "AGNES_API_KEY is missing in Vercel.",
        },
        { status: 500 }
      );
    }

    const prompt = `
Create an original cinematic video for a movie explainer.

Movie topic: ${String(movie).slice(0, 200)}
Narration language: ${String(language)}

Story context:
${String(explanation).slice(0, 2500)}

Create a visually rich, realistic, dramatic scene suitable
for a YouTube movie explainer.

Use original visuals only.
Do not recreate copyrighted movie footage, actors,
recognizable characters, or exact shots.

Use cinematic camera movement, detailed lighting,
realistic environments, and 16:9 composition.
`;

    const requestBody = {
      model: MODEL,
      prompt,
      mode: "text",
      seconds: "5",
      size: "720P",
      aspect_ratio: "16:9",
      n: 1,
    };

    let lastStatus = 503;
    let lastData: any = null;

    // Initial request + maximum 2 retries.
    for (let attempt = 0; attempt <= RETRY_DELAYS.length; attempt++) {
      const response = await fetch(`${API_BASE}/v1/videos`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestBody),
        cache: "no-store",
      });

      const data = await readResponse(response);

      if (response.ok) {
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
          model: MODEL,
          attempts: attempt + 1,
          message: "ভিডিও তৈরির কাজ শুরু হয়েছে।",
        });
      }

      lastStatus = response.status;
      lastData = data;

      // Retry only when Agnes reports a full queue.
      if (!isQueueFull(response.status, data)) {
        return Response.json(
          {
            success: false,
            error: getError(data),
            upstream_status: response.status,
            details: data,
          },
          { status: response.status }
        );
      }

      // No more retries left.
      if (attempt === RETRY_DELAYS.length) {
        break;
      }

      await wait(RETRY_DELAYS[attempt]);
    }

    return Response.json(
      {
        success: false,
        error:
          "Agnes free video queue is still full. Please try again later.",
        code: "video_queue_full",
        upstream_status: lastStatus,
        attempts: RETRY_DELAYS.length + 1,
        details: lastData,
      },
      { status: 503 }
    );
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
          error: "AGNES_API_KEY is missing.",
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

    const data = await readResponse(response);

    if (!response.ok) {
      return Response.json(
        {
          success: false,
          error: getError(data),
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
