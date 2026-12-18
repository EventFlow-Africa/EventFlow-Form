"use client";

/* The "Send to Check-in" settings for one form. Saved on their own (not with the form), because they hold a secret key. */

import { useEffect, useState } from "react";
import Modal from "@/components/ui/Modal";
import { fetchCheckinSettings, saveCheckinSettings, sendCheckinTest, type CheckinMapping, type CheckinSettings } from "@/lib/checkin-client";
import { notifyError, toast } from "@/lib/toast";
import type { FormDoc } from "@/lib/form-types";
import { SelectBox, Switch, TextInput, buttonOutline, buttonPrimary } from "./controls";

const NONE: CheckinMapping = { nameFieldId: "", emailFieldId: "", phoneFieldId: "" };

export default function CheckinSettingsPanel({ form }: { form: FormDoc }) {
  const [saved, setSaved] = useState<CheckinSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [address, setAddress] = useState("");
  const [key, setKey] = useState("");
  const [mapping, setMapping] = useState<CheckinMapping>(NONE);
  const [saving, setSaving] = useState(false);
  const [testOpen, setTestOpen] = useState(false);
  const [testing, setTesting] = useState(false);

  const nameFields = form.fields.filter((f) => f.type === "name" || f.type === "text");
  const emailFields = form.fields.filter((f) => f.type === "email");
  const phoneFields = form.fields.filter((f) => f.type === "tel" || f.type === "text");

  const apply = (s: CheckinSettings, suggest: boolean) => {
    setSaved(s);
    setEnabled(s.enabled);
    setAddress(s.address);
    setKey("");
    // Nothing saved yet: suggest the obvious questions. Nothing is saved until the owner presses Save.
    setMapping(
      suggest && !s.mapping.nameFieldId && !s.mapping.emailFieldId
        ? {
            nameFieldId: (form.fields.find((f) => f.type === "name") ?? form.fields.find((f) => f.type === "text" && /name/i.test(f.label)))?.id ?? "",
            emailFieldId: form.fields.find((f) => f.type === "email")?.id ?? "",
            phoneFieldId: form.fields.find((f) => f.type === "tel")?.id ?? "",
          }
        : s.mapping,
    );
  };

  useEffect(() => {
    let live = true;
    fetchCheckinSettings(form.id)
      .then((s) => live && apply(s, true))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.id]);

  if (failed) return <p className="text-sm text-red-600">Couldn&apos;t load the Check-in settings. Please refresh the page.</p>;
  if (!saved) return <p className="text-sm text-[#5b6478]">Loading…</p>;

  const dirty =
    enabled !== saved.enabled ||
    address.trim() !== saved.address ||
    !!key.trim() ||
    mapping.nameFieldId !== saved.mapping.nameFieldId ||
    mapping.emailFieldId !== saved.mapping.emailFieldId ||
    mapping.phoneFieldId !== saved.mapping.phoneFieldId;
  const missing = enabled && (!address.trim() || (!saved.hasKey && !key.trim()) || !mapping.nameFieldId || !mapping.emailFieldId);

  const save = async () => {
    setSaving(true);
    try {
      const s = await saveCheckinSettings(form.id, { enabled, address: address.trim(), ...(key.trim() ? { key: key.trim() } : {}), mapping });
      apply(s, false);
      toast.success("Check-in settings saved.");
    } catch (err) {
      notifyError(err, "Couldn't save the Check-in settings.");
    } finally {
      setSaving(false);
    }
  };

  const test = async () => {
    setTesting(true);
    try {
      const r = await sendCheckinTest(form.id);
      setSaved(r.settings);
      if (r.ok) toast.success(r.message);
      else toast.error(r.message);
      setTestOpen(false);
    } catch (err) {
      notifyError(err, "Couldn't send the test guest.");
    } finally {
      setTesting(false);
    }
  };

  const pick = (key: keyof CheckinMapping, v: string) => setMapping((m) => ({ ...m, [key]: v }));
  const options = (list: { id: string; label: string }[]) =>
    list.map((f) => (
      <option key={f.id} value={f.id}>
        {f.label || "Untitled question"}
      </option>
    ));

  return (
    <div className="space-y-6">
      {saved.attention && (
        <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          <strong>Needs attention:</strong> {saved.attention.message || "Check-in didn't accept the key."} Paste the new key below and press Save.
        </p>
      )}
      {saved.warning && (
        <p role="status" className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <strong>Warning:</strong> {saved.warning.message}
        </p>
      )}

      <Switch
        label="Send each response to EventFlow Check-in"
        checked={enabled}
        onChange={setEnabled}
        hint="Off by default. When on, every new response registers the guest in your Check-in event. The guest never waits, and a problem here never stops a response from being saved."
      />

      <TextInput
        label="Check-in address"
        placeholder="https://checkin.example.com/api/connect/forms"
        value={address}
        onChange={(e) => setAddress(e.target.value)}
        hint="Copy it from your event in EventFlow Check-in. It must start with https://"
      />

      <div>
        <TextInput
          label="Check-in key"
          type="password"
          autoComplete="off"
          placeholder={saved.hasKey ? `${saved.keyMasked}  (saved. Paste a new key to replace it)` : "efk_…"}
          value={key}
          onChange={(e) => setKey(e.target.value)}
          hint="Starts with efk_. It is stored privately on our server and is never shown again after you save."
        />
        {saved.hasKey && <p className="mt-1.5 text-xs text-[#5b6478]">Saved key: {saved.keyMasked}</p>}
      </div>

      <fieldset className="space-y-4">
        <legend className="text-sm font-medium text-[#0b1437]">Which questions are the guest&apos;s details?</legend>
        <SelectBox label="Name (required)" value={mapping.nameFieldId} onChange={(e) => pick("nameFieldId", e.target.value)}>
          <option value="">Choose a question</option>
          {options(nameFields)}
        </SelectBox>
        <SelectBox label="Email (required)" value={mapping.emailFieldId} onChange={(e) => pick("emailFieldId", e.target.value)}>
          <option value="">Choose a question</option>
          {options(emailFields)}
        </SelectBox>
        <SelectBox label="Phone (optional)" value={mapping.phoneFieldId} onChange={(e) => pick("phoneFieldId", e.target.value)}>
          <option value="">None</option>
          {options(phoneFields)}
        </SelectBox>
        {emailFields.length === 0 && <p className="text-xs text-[#b45309]">Add an Email question to the form first.</p>}
        <p className="text-xs text-[#5b6478]">Every other question is sent to Check-in as an answer (up to 30).</p>
      </fieldset>

      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={save} disabled={saving || !dirty || missing} className={buttonPrimary}>
          {saving ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={() => setTestOpen(true)} disabled={dirty || !saved.address || !saved.hasKey} className={buttonOutline}>
          Send test guest
        </button>
      </div>
      {dirty && <p className="text-xs text-[#5b6478]">Save your changes first, then you can send a test guest.</p>}
      {missing && <p className="text-xs text-[#b45309]">Add the address, the key, and choose the Name and Email questions to switch this on.</p>}

      {testOpen && (
        <Modal
          title="Send a test guest?"
          description="This sends a guest called “Test Guest” to Check-in. It creates a REAL registration in your Check-in event, so you may want to delete it there afterwards."
          onClose={() => setTestOpen(false)}
        >
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => setTestOpen(false)} className={buttonOutline}>
              Cancel
            </button>
            <button type="button" onClick={test} disabled={testing} className={buttonPrimary}>
              {testing ? "Sending…" : "Send test guest"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}