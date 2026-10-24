"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import Logo from "@/components/Logo";

type Props = {
  reauth?: boolean;
  /** Should sign in, create the session cookie, and confirm admin access. Throw on failure. */
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
};

const GENERIC_ERROR = "This account doesn't have admin access.";

export default function AdminLoginForm({ reauth, onEmailSignIn, onGoogleSignIn }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      // Closing the Google window gives an empty message: show nothing.
      if (e instanceof Error && e.message === "") {
        setBusy(false);
        return;
      }
      // One generic message for every failure: never reveal whether an email exists.
      setError(GENERIC_ERROR);
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#081030] px-4">
      <div className="w-full max-w-sm rounded-2xl bg-white p-8 shadow-xl">
        <div className="flex flex-col items-center">
          <Logo href={null} />
          <span className="mt-3 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold tracking-widest text-[#0b1437]">
            ADMIN
          </span>
        </div>

        <h1 className="mt-6 text-center font-dela text-xl text-[#14246b]">Admin sign in</h1>

        {reauth && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-center text-sm text-amber-800">
            Please sign in again to continue.
          </p>
        )}

        <form
          className="mt-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => onEmailSignIn(email.trim(), password));
          }}
        >
          <div>
            <label htmlFor="admin-email" className="text-sm font-medium text-[#0b1437]">Email</label>
            <input
              id="admin-email" type="email" autoComplete="email" required
              value={email} onChange={(e) => setEmail(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2.5 text-sm outline-none focus:border-[#2a55d4] focus:ring-2 focus:ring-[#2a55d4]/20"
            />
          </div>
          <div>
            <label htmlFor="admin-password" className="text-sm font-medium text-[#0b1437]">Password</label>
            <input
              id="admin-password" type="password" autoComplete="current-password" required
              value={password} onChange={(e) => setPassword(e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2.5 text-sm outline-none focus:border-[#2a55d4] focus:ring-2 focus:ring-[#2a55d4]/20"
            />
          </div>

          {error && <p role="alert" className="text-sm text-[#dc2626]">{error}</p>}

          <button
            type="submit" disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#14246b] py-2.5 text-sm font-semibold text-white hover:bg-[#0b1437] disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            Sign in
          </button>
        </form>

        <div className="my-5 flex items-center gap-3 text-xs text-[#5b6478]">
          <span className="h-px flex-1 bg-[#e3e8f0]" /> or <span className="h-px flex-1 bg-[#e3e8f0]" />
        </div>

        <button
          type="button" disabled={busy}
          onClick={() => void run(onGoogleSignIn)}
          className="w-full rounded-lg border border-[#e3e8f0] bg-white py-2.5 text-sm font-semibold text-[#0b1437] hover:bg-[#f6f8fc] disabled:opacity-60"
        >
          Continue with Google
        </button>

        <p className="mt-5 text-center text-sm">
          <Link href="/forgot-password" className="text-[#2a55d4] hover:underline">Forgot your password?</Link>
        </p>
      </div>
    </div>
  );
}