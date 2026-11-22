"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { ApiError, api } from "@/lib/api";
import { rememberedProfileId } from "@/lib/profile-storage";
import { currentUser } from "@/lib/session";
import type { AuthUser } from "@/types/auth";
import type { AssistantAnswer } from "@/types/assistant";

const SAMPLE_QUESTIONS = [
  "What income rules are published for the SC post-matric scholarship?",
  "Which verified schemes list a disability condition?",
  "Explain the documents usually needed for post-matric schemes.",
];

export default function AssistantPage() {
  const [question, setQuestion] = useState("");
  const [profileId, setProfileId] = useState("");
  const [answer, setAnswer] = useState<AssistantAnswer | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setProfileId(params.get("profile") ?? rememberedProfileId() ?? "");
    void currentUser().then((account) => {
      setUser(account);
      setAuthLoaded(true);
    });
  }, []);

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!user) {
      setError("Please sign in before asking the assistant.");
      return;
    }
    if (question.trim().length < 3) {
      setError("Please type a question with at least 3 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await api.post<AssistantAnswer>("/api/v1/assistant/ask", {
        question: question.trim(),
        profile_id: profileId.trim() || null,
      });
      setAnswer(result);
    } catch (caught) {
      setError(
        caught instanceof ApiError ? caught.message : "Could not get an answer.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-3xl font-bold text-slate-900">ScholarFit assistant</h1>
      <p className="mt-2 text-slate-600">
        Ask about published rules in verified scholarship records. The assistant
        explains; it never decides whether you are eligible.
      </p>

      <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
        Grounded only in verified records. Every answer cites an official source
        when a record is used. If a scheme is not verified yet, the assistant will
        say so instead of guessing.
      </div>

      {authLoaded && !user ? (
        <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          Please{" "}
          <Link
            href="/login?next=/assistant"
            className="font-semibold text-amber-800 underline"
          >
            sign in
          </Link>{" "}
          to ask the assistant. Your questions and saved profiles stay private to
          your account.
        </div>
      ) : null}

      <form
        onSubmit={ask}
        className="mt-6 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        <div>
          <label
            htmlFor="profile"
            className="block text-sm font-medium text-slate-700"
          >
            Profile ID (optional, private)
          </label>
          <input
            id="profile"
            value={profileId}
            disabled={!user}
            onChange={(event) => setProfileId(event.target.value)}
            placeholder="Paste your profile UUID to personalise context"
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
          />
        </div>

        <div>
          <label
            htmlFor="question"
            className="block text-sm font-medium text-slate-700"
          >
            Your question
          </label>
          <textarea
            id="question"
            value={question}
            disabled={!user}
            onChange={(event) => setQuestion(event.target.value)}
            rows={4}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            placeholder="For example: What income limit is published for this scheme?"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUESTIONS.map((sample) => (
            <button
              key={sample}
              type="button"
              disabled={!user}
              onClick={() => setQuestion(sample)}
              className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 transition hover:border-emerald-400 hover:text-emerald-700"
            >
              {sample}
            </button>
          ))}
        </div>

        {error ? (
          <p className="whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        ) : null}

        <button
          type="submit"
          disabled={busy || !user}
          className="rounded-lg bg-emerald-700 px-5 py-2 font-medium text-white transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {busy ? "Thinking…" : "Ask the assistant"}
        </button>
      </form>

      {answer ? (
        <section className="mt-8 space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`rounded-full px-3 py-1 font-medium ${
                  answer.grounded
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-amber-100 text-amber-800"
                }`}
              >
                {answer.grounded ? "Grounded in verified records" : "No verified records yet"}
              </span>
              <span className="text-slate-500">Model: {answer.model}</span>
              <span className="text-slate-500">
                Eligibility: not decided by AI
              </span>
            </div>
            <p className="mt-4 whitespace-pre-line text-slate-800">
              {answer.answer}
            </p>
            <p className="mt-4 text-xs text-slate-500">{answer.disclaimer}</p>
          </div>

          {answer.citations.length ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="font-semibold text-slate-900">Official sources</h2>
              <ul className="mt-3 space-y-3">
                {answer.citations.map((citation) => (
                  <li key={citation.scholarship_id} className="text-sm">
                    <a
                      href={citation.official_url}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-emerald-700 underline"
                    >
                      {citation.title}
                    </a>
                    <span className="block text-slate-500">
                      {citation.source_name} · /{citation.slug}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      ) : null}
    </main>
  );
}
