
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

  function handleFiles(files: FileList | null) {
    if (!files) return;

    const selected = Array.from(files)
      .filter((file) =>
        file.type.startsWith("image/") ||
        file.type.startsWith("video/")
      );

    const newAssets = selected.map((file) => ({
      id: `${Date.now()}-${Math.random()}`,
      file,
      url: URL.createObjectURL(file),
    }));

    setAssets((previous) => [...previous, ...newAssets]);
    setMessage(`${selected.length}টি ফাইল যোগ করা হয়েছে।`);
  }

  function removeFile(id: string) {
    setAssets((previous) => {
      const item = previous.find((asset) => asset.id === id);
      if (item) URL.revokeObjectURL(item.url);
      return previous.filter((asset) => asset.id !== id);
    });
  }

  async function generateVideo() {
    if (!prompt.trim()) {
      setMessage("আগে সিনেমার নাম অথবা আইডিয়া লিখো!");
      return;
    }

    if (mode === "Prompt to Video" && !explanation) {
      setMessage(
        "আগে Movie Explain মোডে গিয়ে সিনেমার ব্যাখ্যা তৈরি করো।"
      );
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
        headers: {
          "Content-Type": "application/json",
        },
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
          data.message ||
            "ভিডিও তৈরির অনুরোধ পাঠানো হয়েছে।"
        );
      }
    } catch {
      setMessage("ইন্টারনেট অথবা সার্ভার সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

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
      padding: "15px",
      border: "none",
      borderRadius: "12px",
      background: "#7c3aed",
      color: "white",
      fontSize: "16px",
      fontWeight: "bold",
      marginTop: "12px",
      cursor: "pointer",
    },
  };

  return (
    <main style={styles.page}>
      <div style={{ textAlign: "center", padding: "20px 0" }}>
        <h1 style={{ fontSize: "32px", color: "#a78bfa" }}>
          🎬 CineAI Studio
        </h1>
        <p style={{ color: "#aab4ca" }}>
          AI Movie Explainer & Creative Video Studio
        </p>
      </div>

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
          style={{
            ...styles.button,
            opacity: loading ? 0.6 : 1,
          }}
          onClick={generateVideo}
          disabled={loading}
        >
          {loading ? "⏳ Please Wait..." : "🚀 Generate"}
        </button>
      </section>

      <section style={styles.card}>
        <h2>📁 My Media Library</h2>
        <p style={{ color: "#aab4ca", lineHeight: 1.7 }}>
          নিজের ফোন থেকে মুভি ক্লিপ, ছবি অথবা AI ভিডিও যোগ করো।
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

        <p style={{ color: "#a78bfa", marginTop: "18px" }}>
          মোট ফাইল: {assets.length}
        </p>

        {assets.length === 0 && (
          <p style={{ color: "#8490a8", textAlign: "center" }}>
            এখনো কোনো ছবি বা ভিডিও যোগ করা হয়নি।
          </p>
        )}

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))",
            gap: "12px",
            marginTop: "16px",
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
                minWidth: 0,
              }}
            >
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
                  color: "#d5d9e5",
                }}
              >
                {asset.file.name}
              </p>

              <p style={{ fontSize: "11px", color: "#a78bfa" }}>
                {asset.file.type.startsWith("image/")
                  ? "🖼️ Photo"
                  : "🎬 Video Clip"}
              </p>

              <button
                onClick={() => removeFile(asset.id)}
                style={{
                  width: "100%",
                  padding: "8px",
                  background: "#7f1d1d",
                  color: "white",
                  border: "none",
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      </section>

      {message && (
        <section style={styles.card}>
          <h2>🤖 AI Result</h2>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
            {message}
          </div>
          {videoId && (
            <p style={{ color: "#a78bfa", overflowWrap: "anywhere" }}>
              Video ID: {videoId}
            </p>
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
