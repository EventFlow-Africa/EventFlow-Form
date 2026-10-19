"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Save, Trash2 } from "lucide-react";
import {
  changePassword,
  removeProfilePhoto,
  updateProfile,
  uploadProfilePhoto,
} from "@/lib/auth-client";
import { squareJpegDataUrl } from "@/lib/image-resize";
import type { AccountData } from "@/lib/workspace-data";

const inputCls =
  "h-[50px] w-full rounded-xl border border-[#e3e8f0] bg-white px-4 text-base text-[#0b1437] shadow-sm outline-none transition placeholder:text-[#8a93a6] focus:border-[#14246b] focus:ring-2 focus:ring-[#14246b]/10";

type Message = { kind: "ok" | "error"; text: string } | null;

function Field({
  id,
  label,
  error,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-base font-medium text-[#0b1437]">
        {label}
      </label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Status({ message }: { message: Message }) {
  return (
    <div className="mt-4 min-h-6" aria-live="polite">
      {message && (
        <p className={`text-sm font-medium ${message.kind === "ok" ? "text-emerald-700" : "text-red-600"}`}>
          {message.text}
        </p>
      )}
    </div>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "?";

/* ---------- photo ---------- */

function PhotoField({ account }: { account: AccountData }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(account.photoUrl);
  const [custom, setCustom] = useState(account.hasCustomPhoto);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  const onPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // so choosing the same file again still works
    if (!file) return;

    setMessage(null);
    setBusy(true);
    try {
      const dataUrl = await squareJpegDataUrl(file);
      const saved = await uploadProfilePhoto(dataUrl);
      setUrl(saved.url);
      setCustom(true);
      setMessage({ kind: "ok", text: "Photo updated." });
      router.refresh(); // updates the sidebar
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't update your photo." });
    } finally {
      setBusy(false);
    }
  };

  const onRemove = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const fallback = await removeProfilePhoto();
      setUrl(fallback.url);
      setCustom(false);
      setMessage({ kind: "ok", text: "Photo removed." });
      router.refresh();
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't remove your photo." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-5">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="Your profile photo" referrerPolicy="no-referrer" className="size-20 rounded-full object-cover ring-1 ring-[#e3e8f0]" />
        ) : (
          <span
            aria-hidden
            className="grid size-20 place-items-center rounded-full bg-[#14246b] text-2xl font-semibold text-white"
          >
            {initialsOf(account.name)}
          </span>
        )}

        <div>
          <div className="flex flex-wrap gap-3">
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onPick}
              className="sr-only"
              tabIndex={-1}
              aria-label="Choose a profile photo"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#e3e8f0] bg-white px-4 text-sm font-medium text-[#0b1437] shadow-sm transition hover:border-[#14246b] disabled:opacity-60"
            >
              <Camera className="size-4" aria-hidden /> {busy ? "Working…" : url ? "Change photo" : "Upload photo"}
            </button>
            {custom && (
              <button
                type="button"
                onClick={onRemove}
                disabled={busy}
                className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-medium text-[#5b6478] transition hover:text-red-600 disabled:opacity-60"
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </button>
            )}
          </div>
          <p className="mt-2 text-sm text-[#5b6478]">JPG, PNG or WebP. It&apos;s cropped to a square.</p>
        </div>
      </div>
      <Status message={message} />
    </div>
  );
}

/* ---------- profile ---------- */

function ProfileForm({ account }: { account: AccountData }) {
  const router = useRouter();
  const [saved, setSaved] = useState(account.name);
  const [name, setName] = useState(account.name);
  const [error, setError] = useState("");
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const value = name.trim();
    if (!value) {
      setError("Enter a display name.");
      return;
    }
    if (value.length > 80) {
      setError("Keep your display name under 80 characters.");
      return;
    }
    if (value === saved) {
      setMessage({ kind: "ok", text: "Nothing to save. Your name is already up to date." });
      return;
    }

    setBusy(true);
    try {
      await updateProfile({ name: value });
      setSaved(value);
      setName(value);
      setMessage({ kind: "ok", text: "Profile saved." });
      router.refresh(); // updates the name shown in the sidebar
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't save your profile." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="profile-title">
      <h2 id="profile-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
        Your profile
      </h2>

      <div className="mt-8">
        <PhotoField account={account} />
      </div>

      <form noValidate onSubmit={onSubmit} className="mt-8">
        <Field id="display-name" label="Display name" error={error}>
          <input
            id="display-name"
            autoComplete="name"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError("");
              setMessage(null);
            }}
            aria-invalid={!!error}
            aria-describedby={error ? "display-name-error" : undefined}
            className={inputCls}
          />
        </Field>

        <p className="mt-5 text-base text-[#5b6478]">
          <span className="sr-only">Email: </span>
          {account.email}
        </p>

        <button
          type="submit"
          disabled={busy}
          className="mt-6 inline-flex h-[50px] items-center gap-2.5 rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
        >
          <Save className="size-5" aria-hidden /> {busy ? "Saving…" : "Save profile"}
        </button>
        <Status message={message} />
      </form>
    </section>
  );
}

/* ---------- password ---------- */

function PasswordForm({ hasPassword }: { hasPassword: boolean }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [errors, setErrors] = useState<{ current?: string; next?: string }>({});
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);

    const found: { current?: string; next?: string } = {};
    if (!current) found.current = "Enter your current password.";
    if (next.length < 8) found.next = "Use at least 8 characters.";
    else if (next === current) found.next = "Choose a password that's different from your current one.";
    setErrors(found);
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      await changePassword({ currentPassword: current, newPassword: next });
      setCurrent("");
      setNext("");
      setMessage({ kind: "ok", text: "Password updated." });
    } catch (err) {
      setMessage({ kind: "error", text: err instanceof Error ? err.message : "Couldn't update your password." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="password-title" className="mt-12 border-t border-[#e3e8f0] pt-12">
      <h2 id="password-title" className="text-2xl font-semibold tracking-tight text-[#0b1437]">
        Change password
      </h2>

      {!hasPassword ? (
        <p className="mt-6 text-base text-[#5b6478]">
          You sign in with Google, so there&apos;s no password to change here.
        </p>
      ) : (
        <form noValidate onSubmit={onSubmit} className="mt-10 space-y-7">
          <Field id="current-password" label="Current password" error={errors.current}>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => {
                setCurrent(e.target.value);
                setErrors((s) => ({ ...s, current: undefined }));
              }}
              aria-invalid={!!errors.current}
              aria-describedby={errors.current ? "current-password-error" : undefined}
              className={inputCls}
            />
          </Field>

          <Field id="new-password" label="New password" error={errors.next}>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={next}
              onChange={(e) => {
                setNext(e.target.value);
                setErrors((s) => ({ ...s, next: undefined }));
              }}
              aria-invalid={!!errors.next}
              aria-describedby={errors.next ? "new-password-error" : undefined}
              className={inputCls}
            />
          </Field>

          <div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-[50px] items-center rounded-xl bg-[#14246b] px-5 text-base font-medium text-white shadow-md transition hover:bg-[#0b1437] disabled:opacity-60"
            >
              {busy ? "Updating…" : "Update password"}
            </button>
            <Status message={message} />
          </div>
        </form>
      )}
    </section>
  );
}

export default function AccountSettings({ account }: { account: AccountData }) {
  return (
    <div className="mt-14">
      <ProfileForm account={account} />
      <PasswordForm hasPassword={account.hasPassword} />
    </div>
  );
}