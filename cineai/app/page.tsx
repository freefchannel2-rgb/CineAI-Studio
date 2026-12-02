
"use client";

import { useState, useRef } from "react";
import type { CSSProperties } from "react";
import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";

type MediaFile = {
  id: string;
  file: File;
  url: string;
};

type Mode =
  | "Movie Explain"
  | "Prompt to Video"
  | "Upload Movie Explainer";

export default function Home() {
  const [mode, setMode] = useState<Mode>("Movie Explain");
  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState("Bangla");
  const [duration, setDuration] = useState("3");

  const [message, setMessage] = useState("");
  const [explanation, setExplanation] = useState("");
  const [videoId, setVideoId] = useState("");
  const [loading, setLoading] = useState(false);

  const [assets, setAssets] = useState<MediaFile[]>([]);
  const [selectedId, setSelectedId] = useState("");

  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [effect, setEffect] = useState("None");
  const [transition, setTransition] = useState("Fade");

  const [quality, setQuality] = useState("720");
  const [aspectRatio, setAspectRatio] = useState("16:9");

  const [exporting, setExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportUrl, setExportUrl] = useState("");

  const ffmpegRef = useRef<FFmpeg | null>(null);

  function handleFiles(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files).filter(
      (file) =>
        file.type.startsWith("image/") ||
        file.type.startsWith("video/")
    );

    const newAssets = selected.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      url: URL.createObjectURL(file),
    }));

    setAssets((previous) => [...previous, ...newAssets]);

    if (newAssets.length > 0) {
      setSelectedId(newAssets[0].id);
    }

    setMessage(`${selected.length}টি ফাইল যোগ হয়েছে।`);
  }

  function removeFile(id: string) {
    const item = assets.find((asset) => asset.id === id);

    if (item) {
      URL.revokeObjectURL(item.url);
    }

    setAssets((previous) =>
      previous.filter((asset) => asset.id !== id)
    );

    if (selectedId === id) {
      setSelectedId("");
    }
  }

  const selectedAsset = assets.find(
    (asset) => asset.id === selectedId
  );

  async function generateVideo() {
    if (mode === "Upload Movie Explainer") {
      if (
        !selectedAsset ||
        !selectedAsset.file.type.startsWith("video/")
      ) {
        setMessage(
          "আগে Media Library থেকে একটি ভিডিও নির্বাচন করো।"
        );
        return;
      }

      if (selectedAsset.file.size > 4 * 1024 * 1024) {
        setMessage(
          "পরীক্ষার জন্য ৪ MB-এর ছোট ভিডিও নির্বাচন করো।"
        );
        return;
      }
    } else if (!prompt.trim()) {
      setMessage("আগে সিনেমার নাম অথবা আইডিয়া লিখো!");
      return;
    }

    if (mode === "Prompt to Video" && !explanation.trim()) {
      setMessage(
        "আগে Movie Explain মোডে গিয়ে ব্যাখ্যা তৈরি করো।"
      );
      return;
    }

    setLoading(true);
    setVideoId("");
    setMessage("AI কাজ করছে...");

    try {
      let response: Response;

      if (mode === "Upload Movie Explainer") {
        const formData = new FormData();

        formData.append("video", selectedAsset!.file);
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
                movie: prompt,
                explanation,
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

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "AI উত্তর দিতে পারেনি।");
      } else if (
        mode === "Movie Explain" ||
        mode === "Upload Movie Explainer"
      ) {
        const result =
          data.result || "কোনো উত্তর পাওয়া যায়নি।";

        setExplanation(result);
        setMessage(result);
      } else {
        setVideoId(data.video_id || "");

        setMessage(
          data.message ||
            "ভিডিও তৈরির অনুরোধ পাঠানো হয়েছে।"
        );
      }
    } catch (error) {
      console.error(error);
      setMessage("ইন্টারনেট অথবা সার্ভার সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

  const filters: Record<string, string> = {
    None: "none",
    Cinematic: "contrast(1.2) saturate(0.85)",
    Vintage: "sepia(0.45) contrast(1.1)",
    BlackWhite: "grayscale(1) contrast(1.2)",
    Dream: "brightness(1.12) saturate(1.2)",
  };

  function getExportDimensions() {
    const width = Number(quality);

    if (aspectRatio === "9:16") {
      return {
        width: Math.round(width * 9 / 16),
        height: width,
      };
    }

    if (aspectRatio === "1:1") {
      return {
        width,
        height: width,
      };
    }

    return {
      width,
      height: Math.round(width * 9 / 16),
    };
  }

  async function exportMP4() {
    if (!selectedAsset) {
      setMessage("আগে একটি ছবি অথবা ভিডিও নির্বাচন করো।");
      return;
    }

    if (exporting) return;

    setExporting(true);
    setExportProgress(0);
    setMessage("MP4 তৈরি হচ্ছে। অপেক্ষা করো...");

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

      const inputName = selectedAsset.file.type.startsWith(
        "image/"
      )
        ? "input-image"
        : "input-video";

      await ffmpeg.writeFile(
        inputName,
        await fetchFile(selectedAsset.file)
      );

      const outputName = "cineai-export.mp4";
      const dimensions = getExportDimensions();

      let videoFilter =
        `scale=${dimensions.width}:${dimensions.height}:force_original_aspect_ratio=decrease,pad=${dimensions.width}:${dimensions.height}:(ow-iw)/2:(oh-ih)/2`;

      if (effect === "Cinematic") {
        videoFilter += ",eq=contrast=1.2:saturation=0.85";
      } else if (effect === "Vintage") {
        videoFilter += ",colorchannelmixer=.9:.1:0:0:.2:.8:0:0:0:.1:.7:0";
      } else if (effect === "BlackWhite") {
        videoFilter += ",hue=s=0";
      } else if (effect === "Dream") {
        videoFilter += ",eq=brightness=0.08:saturation=1.2";
      }

      videoFilter += ",format=yuv420p";

      let args: string[];

      if (selectedAsset.file.type.startsWith("image/")) {
        args = [
          "-loop", "1",
          "-framerate", "25",
          "-i", inputName,
          "-t", "5",
          "-vf", videoFilter,
          "-c:v", "libx264",
          "-preset", "ultrafast",
          "-pix_fmt", "yuv420p",
          "-movflags", "+faststart",
          outputName,
        ];
      } else {
        args = [
          "-i", inputName,
          "-vf", videoFilter,
          "-c:v", "libx264",
          "-preset", "ultrafast",
          "-c:a", "aac",
          "-b:a", "128k",
          "-movflags", "+faststart",
          "-shortest",
          outputName,
        ];
      }

      const result = await ffmpeg.exec(args);

      if (result !== 0) {
        throw new Error("FFmpeg ভিডিও তৈরি করতে পারেনি।");
      }

      const output = await ffmpeg.readFile(outputName);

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
      setMessage("তোমার MP4 ভিডিও তৈরি হয়েছে!");
    } catch (error) {
      console.error(error);

      setMessage(
        "Export ব্যর্থ হয়েছে। ইন্টারনেট, ফাইলের আকার অথবা ব্রাউজার মেমোরি পরীক্ষা করো।"
      );
    } finally {
      setExporting(false);
    }
  }

  const styles: Record<string, CSSProperties> = {
    page: {
      minHeight: "100vh",
      background: "#080b16",
      color: "white",
      padding: "24px 16px",
      fontFamily: "Arial, sans-serif",
    },
    card: {
      maxWidth: "750px",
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
      fontSize: "16px",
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

        <label style={styles.label}>Choose Mode</label>

        <select
          style={styles.input}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value as Mode);
            setMessage("");
          }}
        >
          <option value="Movie Explain">Movie Explain</option>
          <option value="Prompt to Video">Prompt to Video</option>
          <option value="Upload Movie Explainer">
            Upload Movie Explainer
          </option>
        </select>

        {mode !== "Upload Movie Explainer" ? (
          <>
            <label style={styles.label}>
              Movie Name / Video Idea
            </label>

            <textarea
              style={{ ...styles.input, minHeight: "100px" }}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="সিনেমার নাম অথবা আইডিয়া লিখো..."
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
              তারপর AI সেটি বিশ্লেষণ করে বাংলা Narration,
              Scene Analysis ও Subtitle তৈরি করবে।
            </p>

            <p style={{ color: "#fbbf24", fontSize: "13px" }}>
              পরীক্ষার সীমা: সর্বোচ্চ ৪ MB।
            </p>

            {selectedAsset && (
              <p style={{ color: "#86efac" }}>
                নির্বাচিত: {selectedAsset.file.name}
              </p>
            )}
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
            <label style={styles.label}>
              Explanation Length
            </label>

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

      <section style={styles.card}>
        <h2>📁 My Media Library</h2>

        <p style={{ color: "#aab4ca" }}>
          নিজের অনুমতিপ্রাপ্ত ছবি ও ভিডিও যোগ করো।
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
            এখানে চাপ দিয়ে ফোনের ফাইল নির্বাচন করো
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
                {selectedId === asset.id
                  ? "Selected"
                  : "Edit This"}
              </button>

              {asset.file.type.startsWith("image/") ? (
                <img
                  src={asset.url}
                  alt={asset.file.name}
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
                {asset.file.name}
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
            selectedAsset.file.type.startsWith("image/") ? (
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

        <div
          style={{
            marginTop: "24px",
            padding: "18px",
            background: "#202b43",
            borderRadius: "12px",
          }}
        >
          <h3>⚙️ Video Export Settings</h3>

          <label style={styles.label}>
            Video Quality
          </label>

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

          <label style={styles.label}>
            Aspect Ratio
          </label>

          <select
            style={styles.input}
            value={aspectRatio}
            onChange={(e) => setAspectRatio(e.target.value)}
          >
            <option value="16:9">16:9 YouTube</option>
            <option value="9:16">9:16 Shorts / Reels</option>
            <option value="1:1">1:1 Square</option>
          </select>

          <h3>🎬 Export MP4 Video</h3>

          <p style={{ color: "#aab4ca", fontSize: "13px" }}>
            নির্বাচিত একটি ছবি ৫ সেকেন্ডের MP4 হবে।
            নির্বাচিত ভিডিও MP4 ফরম্যাটে রূপান্তর হবে।
            Export ফোনের ব্রাউজারেই হবে।
          </p>

          <p style={{ color: "#aab4ca", fontSize: "13px" }}>
            নির্বাচিত সেটিং: {quality}p • {aspectRatio}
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
            {exporting
              ? "⏳ Export হচ্ছে..."
              : "🎥 Export MP4"}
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
        </div>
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
