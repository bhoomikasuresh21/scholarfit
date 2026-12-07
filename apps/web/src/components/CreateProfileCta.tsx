import Link from "next/link";

export default function CreateProfileCta() {
  return (
    <div className="mt-8 rounded-xl bg-brand-50 p-5">
      <h2 className="text-lg font-semibold text-slate-900">
        See which schemes fit you
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-slate-700">
        Create a profile with your own details, then compare it with published
        scholarship rules.
      </p>
      <Link
        href="/login?next=%2Fprofile&mode=register&step=2"
        className="mt-4 inline-flex rounded-lg bg-brand-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-800"
      >
        Create your profile
      </Link>
    </div>
  );
}
