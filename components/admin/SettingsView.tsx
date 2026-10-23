"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import ConfirmDialog from "./ConfirmDialog";
import { Card, PageHeader } from "./ui";
import type { PlatformSettings, SettingsData } from "./types";

type Actions = {
  saveName: (name: string) => Promise<void>;
  uploadPhoto: (file: File) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  signOutAll: () => Promise<void>;
  savePlatform: (settings: PlatformSettings, reason: string) => Promise<void>;
};

type Notice = { ok: boolean; text: string } | null;

function useRunner() {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);
  async function run(fn: () => Promise<void>, okText: string) {
    setBusy(true); setNotice(null);
    try { await fn(); setNotice({ ok: true, text: okText }); }
    catch (e) { setNotice({ ok: false, text: e instanceof Error ? e.message : "Something went wrong." }); }
    finally { setBusy(false); }
  }
  return { busy, notice, run };
}

function Msg({ n }: { n: Notice }) {
  if (!n) return null;
  return <p role={n.ok ? "status" : "alert"} className={`mt-2 text-sm ${n.ok ? "text-emerald-700" : "text-[#dc2626]"}`}>{n.text}</p>;
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 py-3">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint && <span className="block text-xs text-[#5b6478]">{hint}</span>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-1 h-5 w-5 accent-[#2a55d4]" />
    </label>
  );
}

const inputCls = "mt-1 w-full rounded-lg border border-[#e3e8f0] bg-[#f6f8fc] px-3 py-2 text-sm outline-none focus:border-[#2a55d4]";
const primary = "flex items-center gap-2 rounded-lg bg-[#14246b] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0b1437] disabled:opacity-60";

export default function SettingsView({ data, actions }: { data: SettingsData; actions: Actions }) {
  const [name, setName] = useState(data.profile.name);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [platform, setPlatform] = useState<PlatformSettings>(data.platform);
  const [confirmSave, setConfirmSave] = useState(false);

  const nameR = useRunner();
  const photoR = useRunner();
  const passR = useRunner();
  const outR = useRunner();

  return (
    <>
      <PageHeader title="Settings" subtitle="Your admin profile, security and platform controls." />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="My profile">
          <p className="mb-3 text-xs text-[#5b6478]">Signed in as {data.profile.email}</p>
          <label htmlFor="s-name" className="text-xs font-medium text-[#5b6478]">Name</label>
          <input id="s-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={inputCls} />
          <button className={`${primary} mt-3`} disabled={nameR.busy || !name.trim()} onClick={() => void nameR.run(() => actions.saveName(name.trim()), "Name saved.")}>
            {nameR.busy && <Loader2 size={14} className="animate-spin" />} Save name
          </button>
          <Msg n={nameR.notice} />

          <div className="mt-5 border-t border-[#e3e8f0] pt-4">
            <label htmlFor="s-photo" className="text-xs font-medium text-[#5b6478]">Profile photo</label>
            <input
              id="s-photo" type="file" accept="image/png,image/jpeg,image/webp" disabled={photoR.busy}
              onChange={(e) => { const file = e.target.files?.[0]; if (file) void photoR.run(() => actions.uploadPhoto(file), "Photo updated."); }}
              className="mt-1 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#f6f8fc] file:px-3 file:py-2 file:text-sm file:font-medium"
            />
            <Msg n={photoR.notice} />
          </div>
        </Card>

        <Card title="Password">
          <label htmlFor="s-cur" className="text-xs font-medium text-[#5b6478]">Current password</label>
          <input id="s-cur" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} className={inputCls} />
          <label htmlFor="s-new" className="mt-3 block text-xs font-medium text-[#5b6478]">New password</label>
          <input id="s-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} className={inputCls} />
          <button
            className={`${primary} mt-3`} disabled={passR.busy || !cur || next.length < 8}
            onClick={() => void passR.run(async () => { await actions.changePassword(cur, next); setCur(""); setNext(""); }, "Password changed.")}
          >
            {passR.busy && <Loader2 size={14} className="animate-spin" />} Change password
          </button>
          <p className="mt-2 text-xs text-[#5b6478]">At least 8 characters. Use a password you don't use anywhere else.</p>
          <Msg n={passR.notice} />
        </Card>
      </div>

      <Card title="Security" className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#5b6478]">Ends every session of yours on every device, including this one.</p>
          <button
            className="flex items-center gap-2 rounded-lg border border-[#e3e8f0] px-4 py-2 text-sm font-medium hover:bg-[#f6f8fc] disabled:opacity-60"
            disabled={outR.busy} onClick={() => void outR.run(actions.signOutAll, "Signed out everywhere.")}
          >
            {outR.busy && <Loader2 size={14} className="animate-spin" />} Sign out of all my sessions
          </button>
        </div>
        <Msg n={outR.notice} />

        <h3 className="mb-2 mt-5 text-sm font-semibold">My recent admin actions</h3>
        {data.recent.length === 0 ? (
          <p className="text-sm text-[#5b6478]">Nothing yet.</p>
        ) : (
          <ul className="divide-y divide-[#e3e8f0]">
            {data.recent.map((r) => (
              <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 py-2 text-sm">
                <span>{r.summary} <span className="text-xs text-[#5b6478]">({r.targetType})</span></span>
                <span className="text-xs text-[#5b6478]">{r.at}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Platform settings" className="mt-4">
        {!data.isSuperAdmin ? (
          <p className="text-sm text-[#5b6478]">Only super admins can change platform settings.</p>
        ) : (
          <>
            <div className="divide-y divide-[#e3e8f0]">
              <Toggle
                label="Sign-ups open" hint="Turn off to stop new people from creating accounts."
                checked={platform.signupsOpen} onChange={(v) => setPlatform({ ...platform, signupsOpen: v })}
              />
              <Toggle
                label="Public forms accept responses" hint="Turn off to pause all form submissions across the platform."
                checked={platform.publicSubmissionsOpen} onChange={(v) => setPlatform({ ...platform, publicSubmissionsOpen: v })}
              />
              <div className="py-3">
                <label htmlFor="s-ai" className="text-sm font-medium">AI messages per user per day</label>
                <input
                  id="s-ai" type="number" min={0} max={1000} value={platform.aiDailyLimit}
                  onChange={(e) => setPlatform({ ...platform, aiDailyLimit: Math.max(0, Math.min(1000, Number(e.target.value) || 0)) })}
                  className={`${inputCls} max-w-[160px]`}
                />
              </div>
              <div className="py-3">
                <Toggle
                  label="Show announcement banner" hint="Appears at the top of the customer dashboard."
                  checked={platform.announcement.active}
                  onChange={(v) => setPlatform({ ...platform, announcement: { ...platform.announcement, active: v } })}
                />
                <textarea
                  aria-label="Announcement text" rows={2} maxLength={280} value={platform.announcement.text}
                  onChange={(e) => setPlatform({ ...platform, announcement: { ...platform.announcement, text: e.target.value } })}
                  placeholder="e.g. Scheduled maintenance on Sunday 10pm."
                  className={inputCls}
                />
                <p className="mt-1 text-xs text-[#5b6478]">{platform.announcement.text.length}/280</p>
              </div>
            </div>
            <button className={`${primary} mt-2`} onClick={() => setConfirmSave(true)}>Save platform settings</button>
          </>
        )}
      </Card>

      <ConfirmDialog
        open={confirmSave} onClose={() => setConfirmSave(false)} confirmLabel="Save settings"
        title="Save platform settings?"
        description="These affect every customer straight away."
        onConfirm={(reason) => actions.savePlatform(platform, reason)}
      />
    </>
  );
}