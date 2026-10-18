"use client";

/*
  "Join another workspace": paste an invitation link or token. Works on every plan.
  Place at: components/workspace/JoinWorkspace.tsx
  Needs a <Suspense> boundary around it (it reads ?invite=).
*/

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { UserPlus } from "lucide-react";
import { acceptInvitation } from "@/lib/workspace-client";

/** Accepts a full invitation link (…?invite=TOKEN) or a bare token. */
function extractToken(raw: string) {
  const value = raw.trim();
  try {
    return new URL(value).searchParams.get("invite")?.trim() ?? "";
  } catch {
    return value;
  }
}

export default function JoinWorkspace() {
  const router = useRouter();
  const params = useSearchParams();
  const [value, setValue] = useState(params.get("invite") ?? "");
  const [error, setError] = useState("");
  const [joined, setJoined] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setJoined("");

    const token = extractToken(value);
    if (!value.trim()) {
      setError("Paste an invitation link or token.");
      return;
    }
    if (token.length < 8) {
      setError("That doesn't look like a valid invitation.");
      return;
    }

    setBusy(true);
    try {
      const { workspaceName } = await acceptInvitation(token);
      setJoined(`You've joined ${workspaceName}.`);
      setValue("");
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't accept the invitation. Please try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="join-title" className="mt-16 border-t border-[#e3e8f0] pt-12">
      <h2 id="join-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
        Join another workspace
      </h2>

      <form noValidate onSubmit={onSubmit} className="mt-8 flex flex-wrap items-start gap-4">
        <div className="w-full sm:w-[28rem]">
          <label htmlFor="invite-token" className="sr-only">
            Invitation link or token
          </label>
          <input
            id="invite-token"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError("");
            }}
            placeholder="Paste invitation link or token"
            aria-invalid={!!error}
            aria-describedby={error ? "invite-token-error" : undefined}
            className="h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10"
          />
          {error && (
            <p id="invite-token-error" role="alert" className="mt-2 text-sm text-red-600">
              {error}
            </p>
          )}
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-[50px] items-center gap-2.5 rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
        >
          <UserPlus className="size-5" aria-hidden /> {busy ? "Joining…" : "Accept invitation"}
        </button>
      </form>

      {joined && (
        <p role="status" className="mt-4 text-sm font-medium text-emerald-700">
          {joined}
        </p>
      )}

      <p className="mt-5 text-sm text-[#5b6478]">
        Invitations expire in seven days and work only for the invited email. No invitation emails are sent.
      </p>
    </section>
  );
}