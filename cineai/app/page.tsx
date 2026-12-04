
"use client";

import { useState, useRef } from "react";
import type { CSSProperties } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

type Scene = {
  sceneNumber?: number;
  title?: string;
  durationSeconds?: number;
  narration?: string;
  originalClipSuggestion?: string;
  photoSuggestion?: string;
  aiVideoPrompt?: string;
  subtitle?: string;
  cameraMovement?: string;
  transition?: string;
  soundEffect?: string;
  musicMood?: string;
};

type MediaFile = {
  id: string;
  name: string;
  file: File | null;
  url: string;
  kind: "image" | "video";
  source: "upload" | "ai";
  sceneNumber?: number;
};

type Mode =
  | "Movie Explain"
  | "Prompt to Video"
  | "Upload Movie Explainer";

const sleep = (seconds: number) =>
  new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function readJson(response: Response): Promise<any> {
  const raw = await response.text();

  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(
      `সার্ভার থেকে সঠিক JSON পাওয়া যায়নি। HTTP ${response.status}`
    );
  }
}

function getErrorMessage(data: any): string {
  const error = data?.error;

  if (typeof error === "string") return error;

  return (
    error?.message ||
    data?.message ||
    data?.details ||
    "AI সার্ভার অনুরোধ গ্রহণ করেনি।"
  );
}

function isQueueFull(response: Response, data: any): boolean {
  const message = JSON.stringify(data ?? {}).toLowerCase();

  return (
    response.status === 429 ||
    (response.status === 503 &&
      /queue|unavailable|high demand|temporarily|busy|try again|retry later/i.test(message)) ||
    /queue\s*is\s*full|queue full|too many requests|retry later|try again later|server busy|model\s*unavailable|high demand|currently experiencing|temporarily unavailable/i.test(
      message
    )
  );
}

function findVideoUrl(value: any, depth = 0): string {
  if (!value || depth > 8) return "";

  if (typeof value === "string") {
    if (
      /^https?:\/\//i.test(value) &&
      /\.(mp4|webm|mov)(\?|#|$)/i.test(value)
    ) {
      return value;
    }

    return "";
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findVideoUrl(item, depth + 1);
      if (found) return found;
    }

    return "";
  }

  if (typeof value === "object") {
    const keys = [
      "video_url",
      "videoUrl",
      "download_url",
      "downloadUrl",
      "output_url",
      "outputUrl",
      "url",
      "video",
      "output",
      "result",
      "data",
      "outputs",
    ];

    for (const key of keys) {
      const found = findVideoUrl(value[key], depth + 1);
      if (found) return found;
    }
  }

  return "";
}

export default function Home() {
  const [mode, setMode] = useState<Mode>("Movie Explain");
  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState("Bangla");
  const [duration, setDuration] = useState("3");

  const [message, setMessage] = useState("");
  const [explanation, setExplanation] = useState("");
  const [videoId, setVideoId] = useState("");
  const [loading, setLoading] = useState(false);

  const [scenePlan, setScenePlan] = useState<Scene[]>([]);
  const [sceneVideos, setSceneVideos] = useState<
    Record<number, string>
  >({});
  const [generatingScene, setGeneratingScene] =
    useState<number | null>(null);

  const [assets, setAssets] = useState<MediaFile[]>([]);
  const [selectedId, setSelectedId] = useState("");

  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [effect, setEffect] = useState("None");
  const [transition, setTransition] = useState("Fade");

  const [quality, setQuality] = useState("1280");
  const [aspectRatio, setAspectRatio] = useState("16:9");

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportUrl, setExportUrl] = useState("");

  const ffmpegRef = useRef<FFmpeg | null>(null);

  const selectedAsset = assets.find(
    (asset) => asset.id === selectedId
  );

  const filters: Record<string, string> = {
    None: "none",
    Cinematic: "contrast(1.2) saturate(0.85)",
    Vintage: "sepia(0.45) contrast(1.1)",
    BlackWhite: "grayscale(1) contrast(1.2)",
    Dream: "brightness(1.12) saturate(1.2)",
  };

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#080b16",
      color: "white",
      padding: "24px 16px",
      fontFamily: "Arial, sans-serif",
    },
    card: {
      maxWidth: "850px",
      margin: "20px auto",
      padding: "22px",
      background: "#131a2b",
      border: "1px solid #27344f",
      borderRadius: "18px",
    },
    input: {
      width: "100%",
      padding: "14px",
      borderRadius: "10px",
      border: "1px solid #364563",
      background: "#080b16",
      color: "white",
      fontSize: "16px",
      marginTop: "8px",
      marginBottom: "18px",
      boxSizing: "border-box",
    },
    button: {
      width: "100%",
      padding: "14px",
      border: "none",
      borderRadius: "10px",
      background: "#7c3aed",
      color: "white",
      fontSize: "15px",
      fontWeight: "bold",
      marginTop: "10px",
      cursor: "pointer",
    },
    label: {
      display: "block",
      marginTop: "10px",
      color: "#d7dcef",
      fontWeight: "bold",
    },
  };

  function handleFiles(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files).filter(
      (file) =>
        file.type.startsWith("image/") ||
        file.type.startsWith("video/")
    );

    const newAssets: MediaFile[] = selected.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      name: file.name,
      file,
      url: URL.createObjectURL(file),
      kind: file.type.startsWith("image/") ? "image" : "video",
      source: "upload",
    }));

    setAssets((previous) => [...previous, ...newAssets]);

    if (newAssets.length > 0) {
      setSelectedId(newAssets[0].id);
    }

    setMessage(`${newAssets.length}টি ফাইল যোগ হয়েছে।`);
  }

  function removeFile(id: string) {
    const item = assets.find((asset) => asset.id === id);

    if (item && item.file) {
      URL.revokeObjectURL(item.url);
    }

    setAssets((previous) =>
      previous.filter((asset) => asset.id !== id)
    );

    if (selectedId === id) setSelectedId("");
  }

  async function generateVideo() {
    if (loading) return;

    if (mode === "Upload Movie Explainer") {
      if (
        !selectedAsset ||
        !selectedAsset.file ||
        selectedAsset.kind !== "video"
      ) {
        setMessage("আগে Media Library থেকে একটি ভিডিও নির্বাচন করো।");
        return;
      }

      if (selectedAsset.file.size > 4 * 1024 * 1024) {
        setMessage("পরীক্ষার জন্য সর্বোচ্চ ৪ MB ভিডিও ব্যবহার করো।");
        return;
      }
    } else if (!prompt.trim()) {
      setMessage("আগে সিনেমার নাম অথবা আইডিয়া লিখো।");
      return;
    }

    setLoading(true);
    setVideoId("");
    setMessage("AI কাজ করছে...");

    try {
      let response: Response;

      if (mode === "Upload Movie Explainer") {
        const formData = new FormData();
        formData.append("video", selectedAsset!.file!);
        formData.append("language", voice);

        response = await fetch("/api/analyze-movie", {
          method: "POST",
          body: formData,
        });
      } else {
        const endpoint =
          mode === "Movie Explain"
            ? "/api/explain"
            : "/api/video";

        const body =
          mode === "Movie Explain"
            ? {
                prompt,
                language: voice,
                duration: `${duration} minutes`,
              }
            : {
                movie: "Custom Prompt Video",
                prompt,
                language: voice,
              };

        response = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(body),
        });
      }

      const data = await readJson(response);

      if (!response.ok) {
        throw new Error(getErrorMessage(data));
      }

      if (
        mode === "Movie Explain" ||
        mode === "Upload Movie Explainer"
      ) {
        const scenes: Scene[] =
          data.scenes ||
          data.plan?.scenes ||
          [];

        setExplanation(data.result || "");
        setScenePlan(scenes);
        setSceneVideos({});

        setMessage(
          scenes.length > 0
            ? `${scenes.length}টি Scene-এর পরিকল্পনা তৈরি হয়েছে।`
            : data.result || "AI উত্তর তৈরি হয়েছে।"
        );
      } else {
        setVideoId(data.video_id || "");
        setMessage(
          data.message || "ভিডিও তৈরির অনুরোধ পাঠানো হয়েছে।"
        );
      }
    } catch (error) {
      console.error(error);
      setMessage(
        error instanceof Error
          ? error.message
          : "ইন্টারনেট অথবা সার্ভার সমস্যা হয়েছে।"
      );
    } finally {
      setLoading(false);
    }
  }

  async function generateSceneVideo(
    scene: Scene,
    index: number
  ) {
    // একসঙ্গে একটির বেশি Scene তৈরি হতে দেবে না।
    if (generatingScene !== null) return;

    const sceneNumber = scene.sceneNumber || index + 1;

    if (sceneVideos[sceneNumber]) {
      setMessage("এই Scene-এর ভিডিও ইতিমধ্যে তৈরি হয়েছে।");
      return;
    }

    if (!scene.aiVideoPrompt) {
      setMessage("এই Scene-এর AI Video Prompt পাওয়া যায়নি।");
      return;
    }

    setGeneratingScene(sceneNumber);
    setVideoId("");

    try {
      let data: any = null;
      let accepted = false;

      // Free Agnes queue can stay full for several minutes.
      // Use bounded exponential backoff: 30, 60, 120, 240, 480 seconds.
      const retryDelays = [30, 60, 120, 240, 480];

      for (let attempt = 0; attempt <= retryDelays.length; attempt++) {
        setMessage(
          `Scene ${sceneNumber}: AI ভিডিও অনুরোধ পাঠানো হচ্ছে (${attempt + 1}/${retryDelays.length + 1})...`
        );

        const response = await fetch("/api/scene-video", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            movie: prompt,
            scene,
            language: voice,
          }),
        });

        data = await readJson(response);

        if (response.ok && data?.video_id) {
          accepted = true;
          break;
        }

        if (!isQueueFull(response, data)) {
          throw new Error(getErrorMessage(data));
        }

        if (attempt === retryDelays.length) {
          throw new Error(
            "Agnes-এর ফ্রি ভিডিও Queue এখনও পূর্ণ। কিছুক্ষণ পরে আবার চেষ্টা করো। কোনো ভিডিও Task তৈরি হয়নি।"
          );
        }

        const waitSeconds = retryDelays[attempt];

        setMessage(
          `Scene ${sceneNumber}: Agnes-এর ফ্রি সার্ভার ব্যস্ত। ${waitSeconds} সেকেন্ড অপেক্ষা করে আবার চেষ্টা হবে (${attempt + 1}/${retryDelays.length})।`
        );

        await sleep(waitSeconds);
      }

      if (!accepted || !data?.video_id) {
        throw new Error(
          "AI ভিডিওর অনুরোধ গ্রহণ করা হয়নি।"
        );
      }

      const id = String(data.video_id);
      setVideoId(id);

      let videoUrl = "";

      // সর্বোচ্চ ৪ মিনিট পর্যন্ত ভিডিওর অবস্থা পরীক্ষা।
      for (let attempt = 1; attempt <= 24; attempt++) {
        setMessage(
          `Scene ${sceneNumber}: ভিডিও তৈরি হচ্ছে (${attempt}/24)...`
        );

        // Poll Agnes every 10 seconds while the video is processing.
        await sleep(10);

        const statusResponse = await fetch(
          `/api/scene-video?video_id=${encodeURIComponent(id)}`,
          { cache: "no-store" }
        );

        const statusData = await readJson(statusResponse);

        if (!statusResponse.ok) {
          throw new Error(getErrorMessage(statusData));
        }

        videoUrl = findVideoUrl(statusData);

        const status = String(
          statusData.status ||
          statusData.data?.status ||
          ""
        ).toLowerCase();

        if (videoUrl) break;

        if (
          status.includes("fail") ||
          status.includes("error") ||
          status.includes("cancel")
        ) {
          throw new Error(
            "AI ভিডিও তৈরি ব্যর্থ হয়েছে।"
          );
        }
      }

      if (!videoUrl) {
        throw new Error(
          `ভিডিওর URL এখনো পাওয়া যায়নি। Video ID: ${id}`
        );
      }

      const asset: MediaFile = {
        id: `ai-${sceneNumber}-${Date.now()}`,
        name: `AI Scene ${sceneNumber}`,
        file: null,
        url: videoUrl,
        kind: "video",
        source: "ai",
        sceneNumber,
      };

      setAssets((previous) => [...previous, asset]);
      setSelectedId(asset.id);

      setSceneVideos((previous) => ({
        ...previous,
        [sceneNumber]: videoUrl,
      }));

      setMessage(
        `Scene ${sceneNumber}: AI ভিডিও সফলভাবে Media Library-তে যোগ হয়েছে!`
      );
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Scene ভিডিও তৈরি করা যায়নি।"
      );
    } finally {
      setGeneratingScene(null);
    }
  }

  function getExportDimensions() {
    const width = Number(quality);

    if (aspectRatio === "9:16") {
      return {
        width: Math.round(width * 9 / 16),
        height: width,
      };
    }

    if (aspectRatio === "1:1") {
      return { width, height: width };
    }

    return {
      width,
      height: Math.round(width * 9 / 16),
    };
  }

  async function exportMP4() {
    if (assets.length === 0) {
      setMessage("আগে Media Library-তে ফাইল যোগ করো।");
      return;
    }

    if (exporting) return;

    if (assets.length > 8) {
      setMessage(
        "ফোনের মেমোরি বাঁচাতে একবারে সর্বোচ্চ ৮টি ক্লিপ Export করো।"
      );
      return;
    }

    setExporting(true);
    setExportProgress(0);
    setMessage("MP4 তৈরি হচ্ছে...");

    try {
      let ffmpeg = ffmpegRef.current;

      if (!ffmpeg) {
        ffmpeg = new FFmpeg();

        ffmpeg.on("progress", ({ progress }) => {
          setExportProgress(
            Math.min(99, Math.round(progress * 100))
          );
        });

        const baseURL =
          "https://unpkg.com/@ffmpeg/core@0.12.6/dist/umd";

        await ffmpeg.load({
          coreURL: await toBlobURL(
            `${baseURL}/ffmpeg-core.js`,
            "text/javascript"
          ),
          wasmURL: await toBlobURL(
            `${baseURL}/ffmpeg-core.wasm`,
            "application/wasm"
          ),
        });

        ffmpegRef.current = ffmpeg;
      }

      const dimensions = getExportDimensions();

      const filter =
        `scale=${dimensions.width}:${dimensions.height}:force_original_aspect_ratio=decrease,pad=${dimensions.width}:${dimensions.height}:(ow-iw)/2:(oh-ih)/2` +
        (
          effect === "Cinematic"
            ? ",eq=contrast=1.2:saturation=0.85"
            : effect === "Vintage"
              ? ",colorchannelmixer=.9:.1:0:0:.2:.8:0:0:0:.1:.7:0"
              : effect === "BlackWhite"
                ? ",hue=s=0"
                : effect === "Dream"
                  ? ",eq=brightness=0.08:saturation=1.2"
                  : ""
        ) +
        ",format=yuv420p";

      const segments: string[] = [];

      for (let index = 0; index < assets.length; index++) {
        const asset = assets[index];

        setMessage(
          `ক্লিপ ${index + 1}/${assets.length} প্রস্তুত হচ্ছে...`
        );

        const inputName = `input-${index}`;
        const outputName = `segment-${index}.mp4`;

        let bytes: Uint8Array;

        if (asset.file) {
          bytes = await fetchFile(asset.file);
        } else {
          bytes = await fetchFile(asset.url);
        }

        await ffmpeg.writeFile(inputName, bytes);

        let args: string[];

        if (asset.kind === "image") {
          args = [
            "-loop", "1",
            "-framerate", "25",
            "-i", inputName,
            "-t", "5",
            "-vf", filter,
            "-an",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            outputName,
          ];
        } else {
          args = [
            "-i", inputName,
            "-vf", filter,
            "-an",
            "-c:v", "libx264",
            "-preset", "ultrafast",
            "-pix_fmt", "yuv420p",
            "-movflags", "+faststart",
            outputName,
          ];
        }

        const result = await ffmpeg.exec(args);

        if (result !== 0) {
          throw new Error(
            `ক্লিপ ${index + 1} প্রস্তুত করা যায়নি।`
          );
        }

        segments.push(outputName);

        try {
          await ffmpeg.deleteFile(inputName);
        } catch {}
      }

      const concatText = segments
        .map((name) => `file '${name}'`)
        .join("\n");

      await ffmpeg.writeFile(
        "concat-list.txt",
        new TextEncoder().encode(concatText)
      );

      setMessage("সব ক্লিপ একত্রে যুক্ত হচ্ছে...");

      const concatResult = await ffmpeg.exec([
        "-f", "concat",
        "-safe", "0",
        "-i", "concat-list.txt",
        "-c", "copy",
        "-movflags", "+faststart",
        "cineai-final.mp4",
      ]);

      if (concatResult !== 0) {
        throw new Error("ক্লিপগুলো একত্র করা যায়নি।");
      }

      const output = await ffmpeg.readFile("cineai-final.mp4");

      const blob = new Blob(
        [output as BlobPart],
        { type: "video/mp4" }
      );

      const url = URL.createObjectURL(blob);

      setExportUrl((previous) => {
        if (previous) URL.revokeObjectURL(previous);
        return url;
      });

      setExportProgress(100);

      setMessage(
        "তোমার MP4 ভিডিও তৈরি হয়েছে! এই Export-এ ক্লিপের অডিও অন্তর্ভুক্ত হয়নি।"
      );

      for (const name of segments) {
        try {
          await ffmpeg.deleteFile(name);
        } catch {}
      }

      try {
        await ffmpeg.deleteFile("concat-list.txt");
        await ffmpeg.deleteFile("cineai-final.mp4");
      } catch {}
    } catch (error) {
      console.error(error);

      setMessage(
        error instanceof Error
          ? `Export ব্যর্থ: ${error.message}`
          : "Export ব্যর্থ হয়েছে। ফাইলের আকার অথবা ব্রাউজার মেমোরি পরীক্ষা করো।"
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <main style={styles.page}>
      <header style={{ textAlign: "center", padding: "20px 0" }}>
        <h1 style={{ fontSize: "32px", color: "#a78bfa" }}>
          🎬 CineAI Studio
        </h1>

        <p style={{ color: "#aab4ca" }}>
          AI Movie Explainer & Cinematic Video Studio
        </p>
      </header>

      <section style={styles.card}>
        <h2>✨ Create with AI</h2>

        <label style={styles.label}>Choose Your AI Creation Mode</label>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
            gap: "10px",
            marginTop: "10px",
            marginBottom: "18px",
          }}
        >
          {([
            {
              value: "Movie Explain" as Mode,
              title: "🎬 Movie Name to Explainer",
              detail: "মুভির নাম লিখে গল্প ও Scene Plan তৈরি করো",
            },
            {
              value: "Upload Movie Explainer" as Mode,
              title: "📤 Upload Video Explainer",
              detail: "নিজের ভিডিও আপলোড করে বিশ্লেষণ করো",
            },
            {
              value: "Prompt to Video" as Mode,
              title: "✨ Custom Prompt to Video",
              detail: "নিজের কল্পনা লিখে AI ভিডিও তৈরি করো",
            },
          ]).map((item) => {
            const active = mode === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setMode(item.value);
                  setMessage("");
                }}
                aria-pressed={active}
                style={{
                  padding: "14px",
                  minHeight: "94px",
                  textAlign: "left",
                  borderRadius: "12px",
                  border: active ? "2px solid #a78bfa" : "1px solid #364563",
                  background: active ? "#30204f" : "#080b16",
                  color: "white",
                  cursor: "pointer",
                }}
              >
                <strong style={{ display: "block", marginBottom: "8px" }}>
                  {item.title}
                </strong>
                <span style={{ color: "#b9c3d8", fontSize: "13px", lineHeight: 1.5 }}>
                  {item.detail}
                </span>
              </button>
            );
          })}
        </div>

        {mode !== "Upload Movie Explainer" ? (
          <>
            <label style={styles.label}>
              Movie Name / Video Idea
            </label>

            <textarea
              style={{ ...styles.input, minHeight: "100px" }}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                mode === "Prompt to Video"
                  ? "যে ভিডিও বানাতে চাও, বিস্তারিত Prompt লিখো..."
                  : "সিনেমার নাম অথবা আইডিয়া লিখো..."
              }
            />
          </>
        ) : (
          <div
            style={{
              padding: "15px",
              background: "#202b43",
              borderRadius: "12px",
              marginBottom: "18px",
            }}
          >
            <h3>🎞️ Upload Movie Explainer</h3>
            <p style={{ color: "#aab4ca", lineHeight: 1.7 }}>
              Media Library থেকে একটি ছোট ভিডিও নির্বাচন করো।
              AI সেটি বিশ্লেষণ করে Script ও Scene Plan তৈরি করবে।
            </p>
            <p style={{ color: "#fbbf24", fontSize: "13px" }}>
              পরীক্ষার সীমা: সর্বোচ্চ ৪ MB।
            </p>
          </div>
        )}

        <label style={styles.label}>Language</label>

        <select
          style={styles.input}
          value={voice}
          onChange={(e) => setVoice(e.target.value)}
        >
          <option>Bangla</option>
          <option>English</option>
          <option>Hindi</option>
        </select>

        {mode === "Movie Explain" && (
          <>
            <label style={styles.label}>Explanation Length</label>

            <select
              style={styles.input}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            >
              <option value="1">1 Minute</option>
              <option value="3">3 Minutes</option>
              <option value="5">5 Minutes</option>
              <option value="10">10 Minutes</option>
            </select>
          </>
        )}

        <button
          style={{
            ...styles.button,
            opacity: loading ? 0.6 : 1,
          }}
          onClick={generateVideo}
          disabled={loading}
        >
          {loading
            ? "⏳ Please Wait..."
            : mode === "Upload Movie Explainer"
              ? "🔍 Analyze Uploaded Movie"
              : "🚀 Generate"}
        </button>
      </section>

      {scenePlan.length > 0 && (
        <section style={styles.card}>
          <h2>🎬 AI Scene Plan</h2>

          <p style={{ color: "#aab4ca" }}>
            প্রতিটি Scene-এর জন্য আলাদা AI ভিডিও তৈরি করতে পারবে।
            Queue Full হলে অ্যাপ নিজে আবার চেষ্টা করবে।
          </p>

          {scenePlan.map((scene, index) => {
            const number = scene.sceneNumber || index + 1;

            return (
              <article
                key={number}
                style={{
                  padding: "16px",
                  marginTop: "14px",
                  border: "1px solid #364563",
                  borderRadius: "12px",
                  background: "#080b16",
                }}
              >
                <h3>
                  Scene {number}: {scene.title || "Untitled Scene"}
                </h3>

                <p style={{ color: "#aab4ca" }}>
                  সময়: {scene.durationSeconds || 5} সেকেন্ড
                </p>

                <p>
                  <strong>বাংলা Narration:</strong>
                  <br />
                  {scene.narration || "Narration পাওয়া যায়নি।"}
                </p>

                <p>
                  <strong>Subtitle:</strong>
                  <br />
                  {scene.subtitle || "Subtitle পাওয়া যায়নি।"}
                </p>

                <p style={{ color: "#aab4ca" }}>
                  Camera: {scene.cameraMovement || "Cinematic"}
                </p>

                <button
                  style={{
                    ...styles.button,
                    background: sceneVideos[number]
                      ? "#059669"
                      : "#7c3aed",
                    opacity:
                      generatingScene !== null &&
                      generatingScene !== number
                        ? 0.5
                        : 1,
                  }}
                  disabled={generatingScene !== null}
                  onClick={() =>
                    generateSceneVideo(scene, index)
                  }
                >
                  {sceneVideos[number]
                    ? "✅ Video Added"
                    : generatingScene === number
                      ? "⏳ Generating / Auto-Retry..."
                      : `🎥 Generate Scene ${number} Video`}
                </button>
              </article>
            );
          })}

          {explanation && (
            <details style={{ marginTop: "18px" }}>
              <summary>সম্পূর্ণ AI Script দেখো</summary>
              <p style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
                {explanation}
              </p>
            </details>
          )}
        </section>
      )}

      <section style={styles.card}>
        <h2>📁 My Media Library</h2>

        <p style={{ color: "#aab4ca" }}>
          নিজের অনুমতিপ্রাপ্ত ছবি ও ভিডিও যোগ করো।
          AI Scene ভিডিওও এখানে যোগ হবে।
        </p>

        <label
          htmlFor="media-upload"
          style={{
            display: "block",
            padding: "22px",
            marginTop: "16px",
            textAlign: "center",
            background: "#202b43",
            border: "2px dashed #8b5cf6",
            borderRadius: "14px",
            cursor: "pointer",
          }}
        >
          <div style={{ fontSize: "34px" }}>📤</div>
          <strong>Upload Photos & Videos</strong>
          <p style={{ color: "#aab4ca", fontSize: "13px" }}>
            ফোনের ফাইল নির্বাচন করতে এখানে চাপ দাও
          </p>
        </label>

        <input
          id="media-upload"
          type="file"
          accept="image/*,video/*"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          style={{ display: "none" }}
        />

        <p style={{ color: "#a78bfa" }}>
          মোট ফাইল: {assets.length}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns:
              "repeat(auto-fit, minmax(135px, 1fr))",
            gap: "12px",
          }}
        >
          {assets.map((asset) => (
            <div
              key={asset.id}
              style={{
                background: "#080b16",
                border: "1px solid #364563",
                borderRadius: "12px",
                padding: "8px",
              }}
            >
              <button
                style={{
                  ...styles.button,
                  background:
                    selectedId === asset.id
                      ? "#2563eb"
                      : "#364563",
                }}
                onClick={() => setSelectedId(asset.id)}
              >
                {selectedId === asset.id ? "Selected" : "Edit This"}
              </button>

              {asset.kind === "image" ? (
                <img
                  src={asset.url}
                  alt={asset.name}
                  style={{
                    width: "100%",
                    height: "120px",
                    objectFit: "cover",
                    borderRadius: "8px",
                  }}
                />
              ) : (
                <video
                  src={asset.url}
                  controls
                  playsInline
                  style={{
                    width: "100%",
                    height: "120px",
                    objectFit: "cover",
                    borderRadius: "8px",
                  }}
                />
              )}

              <p
                style={{
                  fontSize: "12px",
                  overflowWrap: "anywhere",
                }}
              >
                {asset.name}
              </p>

              <p style={{ color: "#a78bfa", fontSize: "11px" }}>
                {asset.source === "ai" ? "AI Generated" : "Uploaded"}
              </p>

              <button
                onClick={() => removeFile(asset.id)}
                style={{
                  ...styles.button,
                  background: "#7f1d1d",
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section style={styles.card}>
        <h2>🎞️ Cinematic Editor</h2>

        <div
          style={{
            background: "#080b16",
            borderRadius: "12px",
            minHeight: "190px",
            overflow: "hidden",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {selectedAsset ? (
            selectedAsset.kind === "image" ? (
              <img
                src={selectedAsset.url}
                alt="Cinematic preview"
                style={{
                  width: "100%",
                  maxHeight: "300px",
                  objectFit: "contain",
                  transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                  filter: filters[effect],
                  transition: "transform 0.3s ease",
                }}
              />
            ) : (
              <video
                src={selectedAsset.url}
                controls
                playsInline
                style={{
                  width: "100%",
                  maxHeight: "300px",
                  objectFit: "contain",
                  transform: `translate(${panX}px, ${panY}px) scale(${zoom})`,
                  filter: filters[effect],
                }}
              />
            )
          ) : (
            <p style={{ color: "#aab4ca" }}>
              আগে একটি ফাইল নির্বাচন করো।
            </p>
          )}
        </div>

        <h3>🔍 Zoom</h3>
        <input
          type="range"
          min="1"
          max="2.5"
          step="0.1"
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          style={{ width: "100%" }}
        />

        <h3>↔️ Pan Horizontal</h3>
        <input
          type="range"
          min="-100"
          max="100"
          value={panX}
          onChange={(e) => setPanX(Number(e.target.value))}
          style={{ width: "100%" }}
        />

        <h3>↕️ Pan Vertical</h3>
        <input
          type="range"
          min="-100"
          max="100"
          value={panY}
          onChange={(e) => setPanY(Number(e.target.value))}
          style={{ width: "100%" }}
        />

        <h3>🎨 Cinematic Effects</h3>
        <select
          style={styles.input}
          value={effect}
          onChange={(e) => setEffect(e.target.value)}
        >
          <option value="None">Original</option>
          <option value="Cinematic">Cinematic</option>
          <option value="Vintage">Vintage</option>
          <option value="BlackWhite">Black & White</option>
          <option value="Dream">Dream</option>
        </select>

        <h3>✨ Transition Style</h3>
        <select
          style={styles.input}
          value={transition}
          onChange={(e) => setTransition(e.target.value)}
        >
          <option>Fade</option>
          <option>Zoom</option>
          <option>Slide</option>
          <option>Dissolve</option>
        </select>

        <button
          style={{
            ...styles.button,
            background: "#364563",
          }}
          onClick={() => {
            setZoom(1);
            setPanX(0);
            setPanY(0);
            setEffect("None");
            setTransition("Fade");
          }}
        >
          ↩️ Reset Editor
        </button>
      </section>

      <section style={styles.card}>
        <h2>🎥 Final Video Export</h2>

        <label style={styles.label}>Video Quality</label>
        <select
          style={styles.input}
          value={quality}
          onChange={(e) => setQuality(e.target.value)}
        >
          <option value="640">480p</option>
          <option value="1280">720p</option>
          <option value="1920">1080p</option>
          <option value="3840">4K</option>
        </select>

        <label style={styles.label}>Aspect Ratio</label>
        <select
          style={styles.input}
          value={aspectRatio}
          onChange={(e) => setAspectRatio(e.target.value)}
        >
          <option value="16:9">16:9 YouTube</option>
          <option value="9:16">9:16 Shorts / Reels</option>
          <option value="1:1">1:1 Square</option>
        </select>

        <p style={{ color: "#aab4ca", fontSize: "13px" }}>
          Media Library-র সর্বোচ্চ ৮টি ছবি ও ভিডিও ধারাবাহিকভাবে
          একটি MP4-তে যুক্ত হবে। ছবি ৫ সেকেন্ড থাকবে।
          এই Export-এ অডিও ও আলাদা Transition এখনো যুক্ত হয় না।
        </p>

        <button
          style={{
            ...styles.button,
            background: "#059669",
            opacity: exporting ? 0.6 : 1,
          }}
          onClick={exportMP4}
          disabled={exporting}
        >
          {exporting ? "⏳ Export হচ্ছে..." : "🎥 Export All Clips to MP4"}
        </button>

        {exporting && (
          <p style={{ textAlign: "center" }}>
            Progress: {exportProgress}%
          </p>
        )}

        {exportUrl && (
          <div style={{ marginTop: "18px" }}>
            <video
              src={exportUrl}
              controls
              playsInline
              style={{
                width: "100%",
                borderRadius: "10px",
              }}
            />

            <a
              href={exportUrl}
              download="CineAI-Video.mp4"
              style={{
                display: "block",
                textAlign: "center",
                padding: "14px",
                marginTop: "12px",
                borderRadius: "10px",
                background: "#059669",
                color: "white",
                textDecoration: "none",
                fontWeight: "bold",
              }}
            >
              ⬇️ Download MP4
            </a>
          </div>
        )}
      </section>

      {message && (
        <section style={styles.card}>
          <h2>🤖 AI Result / Status</h2>

          <div
            style={{
              whiteSpace: "pre-wrap",
              lineHeight: 1.8,
              overflowWrap: "anywhere",
            }}
          >
            {message}
          </div>

          {videoId && (
            <p>Video ID: {videoId}</p>
          )}
        </section>
      )}

      <footer
        style={{
          textAlign: "center",
          color: "#8490a8",
          padding: "20px",
        }}
      >
        CineAI Studio • Made with AI ❤️
      </footer>
    </main>
  );
}
