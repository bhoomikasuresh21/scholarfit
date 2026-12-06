"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent, KeyboardEvent } from "react";

import { currentUser } from "@/lib/session";
import type { AuthUser } from "@/types/auth";
import type { AssistantAnswer, Citation } from "@/types/assistant";

// Starter questions shown with the welcome message. Tapping one sends it.
const STARTER_QUESTIONS = [
  "What documents do I need for a post-matric scholarship?",
  "How do I check if I am eligible for a scholarship?",
  "I see an error on ScholarFit. What should I do?",
];

const WELCOME_TEXT =
  "Hi! I am the ScholarFit assistant. Ask me about scholarships, documents, or a problem you face on ScholarFit. I will guide you step by step.";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface ChatMessage {
  id: number;
  role: "user" | "assistant";
  text: string;
  imageName?: string;
  imagePreview?: string;
  citations?: Citation[];
  grounded?: boolean;
  model?: string;
  disclaimer?: string;
  needsProfile?: boolean;
}

interface AttachedImage {
  name: string;
  dataUrl: string;
  base64: string;
}

// The backend may answer with the usual AssistantAnswer shape, or say the
// question needs the student's profile. Both are handled here.
type AssistantReply = AssistantAnswer & {
  needs_profile?: boolean;
  requires_profile?: boolean;
  needs_sign_in?: boolean;
};

let nextId = 1;

export default function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { id: 0, role: "assistant", text: WELCOME_TEXT },
  ]);
  const [question, setQuestion] = useState("");
  const [image, setImage] = useState<AttachedImage | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void currentUser().then((account) => setUser(account));
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  function readImageFile(file: File) {
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file, such as a PNG or JPG screenshot.");
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setError("That image is too large. Please choose one smaller than 5 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      const base64 = dataUrl.includes(",")
        ? dataUrl.slice(dataUrl.indexOf(",") + 1)
        : dataUrl;
      setImage({ name: file.name, dataUrl, base64 });
      setError("");
    };
    reader.onerror = () => {
      setError("Could not read that image. Please try another file.");
    };
    reader.readAsDataURL(file);
  }

  function onImagePicked(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) readImageFile(file);
  }

  async function sendQuestion(text: string, attached: AttachedImage | null) {
    const trimmed = text.trim();
    if (!trimmed && !attached) {
      setError("Type a question, or attach a screenshot of the problem.");
      return;
    }
    if (!trimmed && attached) {
      setError(
        "Add a short description of the problem with your screenshot, so I know what to look for.",
      );
      return;
    }

    const userMessage: ChatMessage = {
      id: nextId++,
      role: "user",
      text: trimmed,
      imageName: attached?.name,
      imagePreview: attached?.dataUrl,
    };
    setMessages((previous) => [...previous, userMessage]);
    setQuestion("");
    setImage(null);
    setError("");
    setBusy(true);

    // Plain fetch, not the shared api client: the api client redirects to
    // /login on any 401, but this page must stay open for logged-out
    // students. A 401 or a "profile needed" reply becomes a short inline
    // note with a sign-in link instead of a redirect.
    const body: Record<string, unknown> = { question: trimmed };
    if (user) body.profile_id = "me";
    if (attached) {
      body.image_data = attached.base64;
      body.image_name = attached.name;
    }

    try {
      const response = await fetch("/api/v1/assistant/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data: unknown = await response.json().catch(() => null);
      if (
        response.status === 401 ||
        response.status === 403 ||
        (data &&
          typeof data === "object" &&
          ((data as AssistantReply).needs_profile ||
            (data as AssistantReply).requires_profile ||
            (data as AssistantReply).needs_sign_in))
      ) {
        setMessages((previous) => [
          ...previous,
          {
            id: nextId++,
            role: "assistant",
            text: "To answer this, I need your saved profile.",
            needsProfile: true,
          },
        ]);
        return;
      }
      if (!response.ok || !data || typeof data !== "object") {
        const detail =
          data && typeof data === "object" && "detail" in data
            ? String((data as { detail: unknown }).detail)
            : "Could not get an answer. Please try again.";
        setError(detail);
        return;
      }
      const reply = data as AssistantReply;
      setMessages((previous) => [
        ...previous,
        {
          id: nextId++,
          role: "assistant",
          text: reply.answer,
          citations: reply.citations ?? [],
          grounded: reply.grounded,
          model: reply.model,
          disclaimer: reply.disclaimer,
        },
      ]);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  function ask(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    void sendQuestion(question, image);
  }

  function askOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!busy) void sendQuestion(question, image);
    }
  }

  const showStarters = !messages.some((message) => message.role === "user");

  return (
    <main className="min-h-screen bg-cream px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-4xl">
        <Link
          href="/scholarships"
          className="text-sm text-brand-700 hover:underline"
        >
          ← Back to scholarships
        </Link>

        <header className="mt-6">
          <span className="rounded-full bg-brand-100 px-4 py-1 text-sm font-medium text-brand-800">
            Ask the assistant
          </span>
          <h1 className="display-heading mt-3 text-3xl font-bold text-slate-900 sm:text-4xl">
            ScholarFit assistant
          </h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Ask about scholarships, documents, or a problem on ScholarFit. The
            assistant explains in simple words. It never decides if you are
            eligible.
          </p>
        </header>

        <div className="mt-6 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          Answers come only from verified records. Every answer cites an
          official source when a record is used. If a scheme is not verified
          yet, the assistant will say so instead of guessing.
        </div>

        <section
          aria-label="Chat with the ScholarFit assistant"
          className="mt-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6"
        >
          <div className="space-y-4">
            {messages.map((message) =>
              message.role === "user" ? (
                <div key={message.id} className="flex justify-end">
                  <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-brand-700 px-4 py-3 text-sm text-white">
                    <p className="whitespace-pre-line">{message.text}</p>
                    {message.imagePreview ? (
                      <span className="mt-2 block">
                        <img
                          src={message.imagePreview}
                          alt={message.imageName ?? "Attached screenshot"}
                          className="max-h-40 rounded-lg border border-white/40 object-contain"
                        />
                        <span className="mt-1 block text-xs text-white/80">
                          Screenshot: {message.imageName}
                        </span>
                      </span>
                    ) : null}
                  </div>
                </div>
              ) : (
                <div key={message.id} className="flex justify-start">
                  <div className="max-w-[85%] rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-800">
                    <p className="whitespace-pre-line">{message.text}</p>
                    {message.needsProfile ? (
                      <p className="mt-2">
                        Please{" "}
                        <Link
                          href="/login?next=/assistant"
                          className="font-semibold text-brand-700 underline"
                        >
                          sign in
                        </Link>{" "}
                        so I can use your profile, then ask again.
                      </p>
                    ) : null}
                    {message.citations && message.citations.length > 0 ? (
                      <div className="mt-3 border-t border-slate-200 pt-3">
                        <p className="text-xs font-semibold text-slate-700">
                          Official sources
                        </p>
                        <ul className="mt-1 space-y-1">
                          {message.citations.map((citation) => (
                            <li key={citation.scholarship_id}>
                              <a
                                href={citation.official_url}
                                target="_blank"
                                rel="noreferrer"
                                className="font-medium text-brand-700 underline"
                              >
                                {citation.title}
                              </a>
                              <span className="block text-xs text-slate-500">
                                {citation.source_name} · /{citation.slug}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                    {message.grounded !== undefined ? (
                      <p className="mt-3 text-xs text-slate-500">
                        {message.grounded
                          ? "Grounded in verified records"
                          : "No verified records yet"}
                        {message.model ? ` · Model: ${message.model}` : ""}
                        {" · Eligibility: not decided by AI"}
                      </p>
                    ) : null}
                    {message.disclaimer ? (
                      <p className="mt-1 text-xs text-slate-500">
                        {message.disclaimer}
                      </p>
                    ) : null}
                  </div>
                </div>
              ),
            )}

            {busy ? (
              <div className="flex justify-start">
                <div
                  aria-label="Assistant is typing"
                  className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500" />
                  <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500 [animation-delay:150ms]" />
                  <span className="h-2 w-2 animate-pulse rounded-full bg-brand-500 [animation-delay:300ms]" />
                  <span className="ml-1 text-xs text-slate-500">
                    Assistant is typing…
                  </span>
                </div>
              </div>
            ) : null}
            <div ref={chatEndRef} />
          </div>

          {showStarters ? (
            <div className="mt-4 flex flex-wrap gap-2">
              {STARTER_QUESTIONS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  disabled={busy}
                  onClick={() => void sendQuestion(starter, null)}
                  className="rounded-full border border-slate-300 px-3 py-1 text-xs text-slate-600 transition hover:border-brand-400 hover:text-brand-700 disabled:opacity-60"
                >
                  {starter}
                </button>
              ))}
            </div>
          ) : null}

          <form onSubmit={ask} className="mt-4 border-t border-slate-200 pt-4">
            {image ? (
              <div className="mb-3 flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-2">
                <img
                  src={image.dataUrl}
                  alt={`Preview of ${image.name}`}
                  className="h-16 w-16 rounded object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-700">
                    {image.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    The assistant will guide you step by step from this
                    screenshot and your description.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setImage(null)}
                  aria-label="Remove attached screenshot"
                  className="rounded-full px-2 py-1 text-sm text-slate-500 hover:bg-slate-200 hover:text-slate-700"
                >
                  ✕
                </button>
              </div>
            ) : null}

            <label
              htmlFor="question"
              className="block text-sm font-medium text-slate-700"
            >
              Your question
            </label>
            <textarea
              id="question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={askOnEnter}
              rows={2}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
              placeholder="For example: What income limit is published for this scheme?"
            />
            <p className="mt-1 text-xs text-slate-500">
              Stuck on an error? Attach a screenshot and describe the problem —
              the assistant will guide you step by step.
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Attach a screenshot"
              onChange={onImagePicked}
            />

            {error ? (
              <p className="mt-3 whitespace-pre-line rounded-lg bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-brand-400 hover:text-brand-700"
              >
                Attach screenshot
              </button>
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-brand-700 px-5 py-2 text-sm font-medium text-white transition hover:bg-brand-800 disabled:opacity-60"
              >
                {busy ? "Thinking…" : "Send"}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
