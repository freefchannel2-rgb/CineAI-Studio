
"use client";

import { useState } from "react";

type MediaFile = {
  id: string;
  file: File;
  url: string;
};

export default function Home() {
  const [mode, setMode] = useState("Movie Explain");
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

    setMessage(`${selected.length}টি ফাইল যোগ করা হয়েছে।`);
  }

  function removeFile(id: string) {
    setAssets((previous) => {
      const item = previous.find((asset) => asset.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return previous.filter((asset) => asset.id !== id);
    });

    if (selectedId === id) {
      setSelectedId("");
    }
  }

  async function generateVideo() {
    if (!prompt.trim()) {
      setMessage("আগে সিনেমার নাম অথবা আইডিয়া লিখো!");
      return;
    }

    if (mode === "Prompt to Video" && !explanation) {
      setMessage("আগে Movie Explain মোডে গিয়ে সিনেমার ব্যাখ্যা তৈরি করো।");
      return;
    }

    setLoading(true);
    setVideoId("");
    setMessage("AI কাজ করছে... ❤️");

    try {
      const endpoint =
        mode === "Movie Explain" ? "/api/explain" : "/api/video";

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

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "AI উত্তর দিতে পারেনি।");
      } else if (mode === "Movie Explain") {
        const result = data.result || "কোনো উত্তর পাওয়া যায়নি।";
        setExplanation(result);
        setMessage(result);
      } else {
        setVideoId(data.video_id || "");
        setMessage(
          data.message || "ভিডিও তৈরির অনুরোধ পাঠানো হয়েছে।"
        );
      }
    } catch {
      setMessage("ইন্টারনেট অথবা সার্ভার সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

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

  const styles: { [key: string]: React.CSSProperties } = {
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

        <label>Choose Mode</label>
        <select
          style={styles.input}
          value={mode}
          onChange={(e) => {
            setMode(e.target.value);
            setMessage("");
          }}
        >
          <option>Movie Explain</option>
          <option>Prompt to Video</option>
        </select>

        <label>Movie Name / Video Idea</label>
        <textarea
          style={{ ...styles.input, minHeight: "100px" }}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="সিনেমার নাম অথবা আইডিয়া লিখো..."
        />

        <label>Language</label>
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
            <label>Explanation Length</label>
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
          style={{ ...styles.button, opacity: loading ? 0.6 : 1 }}
          onClick={generateVideo}
          disabled={loading}
        >
          {loading ? "⏳ Please Wait..." : "🚀 Generate"}
        </button>
      </section>

      <section style={styles.card}>
        <h2>📁 My Media Library</h2>
        <p style={{ color: "#aab4ca", lineHeight: 1.7 }}>
          নিজের ফোন থেকে অনুমতিপ্রাপ্ত ভিডিও ক্লিপ, ছবি অথবা AI ভিডিও যোগ করো।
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
            gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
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
                  background: selectedId === asset.id ? "#2563eb" : "#364563",
                }}
                onClick={() => setSelectedId(asset.id)}
              >
                {selectedId === asset.id ? "Selected" : "Edit This"}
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

              <p style={{ fontSize: "12px", overflowWrap: "anywhere" }}>
                {asset.file.name}
              </p>

              <button
                onClick={() => removeFile(asset.id)}
                style={{ ...styles.button, background: "#7f1d1d" }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      <section style={styles.card}>
        <h2>🎞️ Cinematic Editor</h2>
        <p style={{ color: "#aab4ca" }}>
          ছবি বা ভিডিও নির্বাচন করে নিচের Preview নিয়ন্ত্রণ করো।
        </p>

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
                  transition: "transform 0.3s ease, filter 0.3s ease",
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
                  transition: "transform 0.3s ease, filter 0.3s ease",
                }}
              />
            )
          ) : (
            <p style={{ color: "#aab4ca" }}>
              আগে My Media Library থেকে একটি ফাইল নির্বাচন করো।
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
        <p>Zoom: {zoom.toFixed(1)}x</p>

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
          style={{ ...styles.button, background: "#364563" }}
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

        <p style={{ color: "#aab4ca", fontSize: "13px" }}>
          নির্বাচিত Transition: {transition}
        </p>
        <p style={{ color: "#fbbf24", fontSize: "13px" }}>
          এটি এখন Preview Editor। MP4 Export ও বাস্তব Transition Rendering পরের ধাপে যোগ হবে।
        </p>
      </section>

      {message && (
        <section style={styles.card}>
          <h2>🤖 AI Result</h2>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
            {message}
          </div>
          {videoId && <p>Video ID: {videoId}</p>}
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
