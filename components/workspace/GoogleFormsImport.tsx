"use client";

import { useEffect, useState } from "react";
import { ClipboardList, Loader2 } from "lucide-react";
import { importFromGoogleForms } from "@/lib/workspace-client";
import type { FormDraft } from "@/lib/workspace-data";

/**
 * "Import from Google Forms": the person signs in to Google, picks one of their forms in
 * Google's own file picker, and we read it through the Forms API.
 *
 * Needs three public settings (see the setup notes). Without them this renders nothing.
 *   NEXT_PUBLIC_GOOGLE_CLIENT_ID   OAuth client ID (Web application)
 *   NEXT_PUBLIC_GOOGLE_API_KEY     browser API key (allowed for the Picker API only)
 *   NEXT_PUBLIC_GOOGLE_APP_ID      the Google Cloud project NUMBER
 *
 * The permission asked for is "drive.file": the app can only see the one form the person picks.
 */

const CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const API_KEY = process.env.NEXT_PUBLIC_GOOGLE_API_KEY;
const APP_ID = process.env.NEXT_PUBLIC_GOOGLE_APP_ID;
const SCOPE = "https://www.googleapis.com/auth/drive.file";

const GSI_SRC = "https://accounts.google.com/gsi/client";
const GAPI_SRC = "https://apis.google.com/js/api.js";

/* Google's scripts have no bundled types, so they are used loosely here. */
/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any;
    gapi?: any;
  }
}

function loadScript(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
    if (existing) {
      if (existing.dataset.loaded === "1") return resolve();
      existing.addEventListener("load", () => resolve());
      existing.addEventListener("error", () => reject(new Error("load")));
      return;
    }
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.defer = true;
    s.onload = () => {
      s.dataset.loaded = "1";
      resolve();
    };
    s.onerror = () => reject(new Error("load"));
    document.head.appendChild(s);
  });
}

type Props = {
  disabled?: boolean;
  onImported: (result: { draft: FormDraft; notes: string[] }) => void;
  onError: (message: string) => void;
};

export default function GoogleFormsImport({ disabled, onImported, onError }: Props) {
  const configured = !!(CLIENT_ID && API_KEY && APP_ID);
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState<"idle" | "connecting" | "importing">("idle");

  // Load Google's tools in advance, so the sign-in window opens straight after the click.
  useEffect(() => {
    if (!configured) return;
    let cancelled = false;
    Promise.all([loadScript(GSI_SRC), loadScript(GAPI_SRC)])
      .then(() => new Promise<void>((resolve) => window.gapi.load("picker", { callback: resolve })))
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        /* the button stays disabled; clicking it explains */
      });
    return () => {
      cancelled = true;
    };
  }, [configured]);

  if (!configured) {
    // Visitors see nothing. While developing, say what is missing so the button isn't a mystery.
    if (process.env.NODE_ENV !== "development") return null;
    const missing = [
      !CLIENT_ID && "NEXT_PUBLIC_GOOGLE_CLIENT_ID",
      !API_KEY && "NEXT_PUBLIC_GOOGLE_API_KEY",
      !APP_ID && "NEXT_PUBLIC_GOOGLE_APP_ID",
    ].filter(Boolean);
    return (
      <>
        <p className="rounded-xl border border-dashed border-[#d9dfeb] bg-white px-4 py-3 text-sm text-[#5b6478]">
          Developer note: &ldquo;Import from Google Forms&rdquo; is hidden because {missing.join(", ")}{" "}
          {missing.length === 1 ? "isn't" : "aren't"} set. Add {missing.length === 1 ? "it" : "them"} to .env.local and restart the
          dev server. This note doesn&apos;t show on your live site.
        </p>
        <p className="my-8 text-center text-sm text-[#5b6478]">or</p>
      </>
    );
  }

  const start = async () => {
    if (!ready || step !== "idle") {
      if (!ready) onError("Google's tools haven't loaded. Check your connection, or an ad blocker, and reload the page.");
      return;
    }
    setStep("connecting");
    let token = "";
    try {
      token = await new Promise<string>((resolve, reject) => {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: (resp: any) => (resp?.access_token ? resolve(resp.access_token) : reject(new Error(resp?.error || "denied"))),
          error_callback: (err: any) => reject(new Error(err?.type || "closed")),
        });
        client.requestAccessToken({ prompt: "" });
      });

      const picked = await new Promise<string | null>((resolve) => {
        const g = window.google.picker;
        new g.PickerBuilder()
          .addView(g.ViewId.FORMS)
          .setOAuthToken(token)
          .setDeveloperKey(API_KEY)
          .setAppId(APP_ID)
          .setTitle("Choose a Google Form to import")
          .setCallback((data: any) => {
            if (data.action === g.Action.PICKED) resolve(data.docs?.[0]?.id ?? null);
            else if (data.action === g.Action.CANCEL) resolve(null);
          })
          .build()
          .setVisible(true);
      });

      if (!picked) {
        setStep("idle");
        return;
      }

      setStep("importing");
      const result = await importFromGoogleForms({ accessToken: token, fileId: picked });
      onImported(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      // Closing the Google window is not an error worth showing.
      if (msg && !["closed", "popup_closed", "popup_failed_to_open", "denied", "access_denied"].includes(msg)) {
        onError(msg);
      } else if (msg === "popup_failed_to_open") {
        onError("Your browser blocked the Google window. Allow pop-ups for this site and try again.");
      }
    } finally {
      // Give the access back to Google as soon as we're done with it.
      if (token) {
        try {
          window.google?.accounts?.oauth2?.revoke(token, () => {});
        } catch {
          /* nothing to do */
        }
      }
      setStep("idle");
    }
  };

  const busy = step !== "idle";

  return (
    <>
      <div>
        <p className="mb-2 text-base font-medium text-[#0b1437]">Import from Google Forms</p>
        <button
          type="button"
          onClick={start}
          disabled={disabled || busy}
          className="inline-flex h-12 items-center gap-2.5 rounded-xl border border-[#e3e8f0] bg-white px-5 text-base font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
        >
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <ClipboardList className="size-5 text-[#14246b]" aria-hidden />}
          {step === "connecting" ? "Waiting for Google…" : step === "importing" ? "Reading your form…" : "Connect Google and choose a form"}
        </button>
        <p className="mt-2 text-sm text-[#5b6478]">
          You sign in with Google and pick one of your forms. We can only see the form you pick, nothing else in your Google
          account, and your access is removed as soon as the import finishes.
        </p>
      </div>
      <p className="my-8 text-center text-sm text-[#5b6478]">or</p>
    </>
  );
}