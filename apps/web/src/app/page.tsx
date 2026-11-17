export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-slate-50 px-6 text-center">
      <span className="rounded-full bg-emerald-100 px-4 py-1 text-sm font-medium text-emerald-800">
        Foundation build
      </span>
      <h1 className="text-5xl font-bold tracking-tight text-slate-900">
        ScholarFit
      </h1>
      <p className="max-w-xl text-lg text-slate-600">
        Find what you qualify for. Understand why. Get ready to apply.
      </p>
      <p className="text-sm text-slate-500">
        Backend health:{" "}
        <a
          className="font-medium text-emerald-700 underline"
          href="http://localhost:8000/api/v1/health"
        >
          http://localhost:8000/api/v1/health
        </a>
      </p>
    </main>
  );
}
