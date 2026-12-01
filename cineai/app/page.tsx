"use client";

import { useState } from "react";

export default function Home() {
  const [mode, setMode] = useState("prompt");
  const [prompt, setPrompt] = useState("");
  const [message, setMessage] = useState("");

  return (
    <main className="min-h-screen bg-[#080910] text-white px-4 py-6">
      <div className="mx-auto max-w-3xl">

        {/* HEADER */}
        <header className="flex items-center gap-3 border-b border-white/10 pb-5">
          <div className="rounded-xl bg-violet-600 p-3 text-2xl">
            🎬
          </div>
          <div>
            <h1 className="text-xl font-bold">
              CineAI <span className="text-violet-400">Studio</span>
            </h1>
            <p className="text-xs text-gray-400">
              AI VIDEO CREATOR
            </p>
          </div>
        </header>

        {/* HERO */}
        <section className="py-10 text-center">
          <p className="mb-3 text-sm text-violet-300">
            ✨ YOUR AI VIDEO WORKSPACE
          </p>

          <h2 className="text-4xl font-extrabold leading-tight">
            Create Videos
            <br />
            <span className="text-violet-400">
              From Your Imagination
            </span>
          </h2>

          <p className="mx-auto mt-4 max-w-md text-sm leading-6 text-gray-400">
            Turn your ideas into cinematic videos or create
            movie explanation content with AI.
          </p>
        </section>

        {/* MODE BUTTONS */}
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => {
              setMode("prompt");
              setMessage("");
            }}
            className={`rounded-2xl border p-4 text-left ${
              mode === "prompt"
                ? "border-violet-500 bg-violet-600/20"
                : "border-white/10 bg-white/5"
            }`}
          >
            <div className="text-2xl">✨</div>
            <p className="mt-2 font-bold">Prompt to Video</p>
            <p className="mt-1 text-xs text-gray-400">
              Create from your idea
            </p>
          </button>

          <button
            onClick={() => {
              setMode("movie");
              setMessage("");
            }}
            className={`rounded-2xl border p-4 text-left ${
              mode === "movie"
                ? "border-fuchsia-500 bg-fuchsia-600/20"
                : "border-white/10 bg-white/5"
            }`}
          >
            <div className="text-2xl">🎞️</div>
            <p className="mt-2 font-bold">Movie Explain</p>
            <p className="mt-1 text-xs text-gray-400">
              Explain a movie story
            </p>
          </button>
        </div>

        {/* INPUT BOX */}
        <section className="mt-5 rounded-3xl border border-white/10 bg-[#12131c] p-5">
          <h3 className="text-lg font-bold">
            {mode === "prompt"
              ? "Describe your video"
              : "Enter movie details"}
          </h3>

          <textarea
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              setMessage("");
            }}
            placeholder={
              mode === "prompt"
                ? "Write your video idea here..."
                : "Write movie name or story details here..."
            }
            className="mt-4 min-h-36 w-full rounded-2xl border border-white/10 bg-[#080910] p-4 text-sm leading-6 outline-none focus:border-violet-500"
          />

          <div className="mt-4 grid grid-cols-2 gap-3">
            <select className="rounded-xl border border-white/10 bg-[#080910] p-3 text-sm">
              <option>Bangla Voice</option>
              <option>English Voice</option>
              <option>Hindi Voice</option>
            </select>

            <select className="rounded-xl border border-white/10 bg-[#080910] p-3 text-sm">
              <option>1 Minute</option>
              <option>3 Minutes</option>
              <option>5 Minutes</option>
              <option>10 Minutes</option>
            </select>
          </div>

          <button
            onClick={() => {
              if (!prompt.trim()) {
                setMessage("আগে ভিডিওর আইডিয়া বা মুভির নাম লেখো।");
              } else {
                setMessage(
                  "তোমার আইডিয়া প্রস্তুত! পরবর্তী ধাপে AI Engine যুক্ত করব ইনশাআল্লাহ।"
                );
              }
            }}
            className="mt-5 w-full rounded-2xl bg-violet-600 p-4 font-bold"
          >
            ✨ Generate Video
          </button>

          {message && (
            <p className="mt-4 rounded-xl bg-violet-500/10 p-3 text-center text-sm text-violet-200">
              {message}
            </p>
          )}
        </section>

        {/* FEATURES */}
        <section className="mt-10">
          <h3 className="mb-4 text-center text-xl font-bold">
            AI Creative Tools
          </h3>

          <div className="grid gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              🎞️ <b>Movie Explainer</b>
              <p className="mt-2 text-sm text-gray-400">
                Movie story, explanation and narration workflow.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              ✨ <b>Prompt to Video</b>
              <p className="mt-2 text-sm text-gray-400">
                Transform your imagination into video concepts.
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              🎙️ <b>AI Voice & Subtitles</b>
              <p className="mt-2 text-sm text-gray-400">
                Narration and subtitles for your videos.
              </p>
            </div>
          </div>
        </section>

        <footer className="mt-10 border-t border-white/10 py-5 text-center text-xs text-gray-500">
          CineAI Studio • Create Something Amazing
        </footer>

      </div>
    </main>
  );
}
