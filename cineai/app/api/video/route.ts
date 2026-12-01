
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

    const apiKey = process.env.AGNES_API_KEY;

    if (!apiKey) {
      return Response.json(
        { error: "AGNES_API_KEY is missing in Vercel." },
        { status: 500 }
      );
    }

    const prompt = `
Create an original cinematic video for a movie explainer.
Movie topic: ${movie}
Narration language: ${language}
Story context: ${String(explanation).slice(0, 2500)}

Create a visually rich, realistic, dramatic scene suitable
for a YouTube movie explainer. Use original visuals only.
Do not recreate copyrighted movie footage, actors,
recognizable characters, or exact shots.
Use cinematic camera movement, detailed lighting,
realistic environments, and 16:9 composition.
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
          prompt,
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
        { error: data.error?.message || data.message || JSON.stringify(data) },
        { status: response.status }
      );
    }

    return Response.json({
      success: true,
      video_id: data.video_id || data.id,
      status: data.status || "processing",
      model: "agnes-video-2.5-flash",
      message: "ভিডিও তৈরির কাজ শুরু হয়েছে।",
    });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : String(error),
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
      `https://apihub.agnes-ai.com/agnesapi?video_id=${encodeURIComponent(videoId)}&model_name=agnes-video-2.5-flash`,
      {
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        cache: "no-store",
      }
    );

    const data = await result.json();

    return Response.json(data, { status: result.status });
  } catch (error) {
    return Response.json(
      {
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    );
  }
}
