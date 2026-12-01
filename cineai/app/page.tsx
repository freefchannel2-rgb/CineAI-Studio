
"use client";

import { useState } from "react";

export default function Home() {
  const [mode, setMode] = useState("Movie Explain");
  const [prompt, setPrompt] = useState("");
  const [voice, setVoice] = useState("Bangla");
  const [duration, setDuration] = useState("3");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function generateVideo() {
    if (!prompt.trim()) {
      setMessage("আগে সিনেমার নাম অথবা তোমার আইডিয়া লিখো!");
      return;
    }

    if (mode === "Prompt to Video") {
      setMessage(
        "তোমার ভিডিও আইডিয়া প্রস্তুত! ভিডিও তৈরির Engine পরবর্তী ধাপে যুক্ত করা হবে।"
      );
      return;
    }

    setLoading(true);
    setMessage("Gemini AI তোমার সিনেমাটি ব্যাখ্যা করছে... অপেক্ষা করো ❤️");

    try {
      const response = await fetch("/api/explain", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          language: voice,
          duration: `${duration} minutes`,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setMessage(data.error || "AI উত্তর দিতে পারেনি। আবার চেষ্টা করো।");
      } else {
        setMessage(data.result || "কোনো উত্তর পাওয়া যায়নি।");
      }
    } catch {
      setMessage("ইন্টারনেট বা সার্ভার সমস্যা হয়েছে। আবার চেষ্টা করো।");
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
      maxWidth: "700px",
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
      fontSize: "17px",
      fontWeight: "bold",
      marginTop: "12px",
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

        <label>
          {mode === "Movie Explain"
            ? "Movie Name"
            : "Describe Your Video Idea"}
        </label>

        <textarea
          style={{ ...styles.input, minHeight: "130px" }}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder={
            mode === "Movie Explain"
              ? "সিনেমার নাম লিখো..."
              : "তুমি কেমন ভিডিও বানাতে চাও লিখো..."
          }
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

      {message && (
        <section style={styles.card}>
          <h2>🤖 AI Result</h2>
          <div style={{ whiteSpace: "pre-wrap", lineHeight: 1.8 }}>
            {message}
          </div>
        </section>
      )}

      <footer style={{ textAlign: "center", color: "#8490a8", padding: "20px" }}>
        CineAI Studio • Made with AI ❤️
      </footer>
    </main>
  );
}
