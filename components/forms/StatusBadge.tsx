import type { FormStatus } from "@/lib/forms";

export function StatusBadge({ status }: { status: FormStatus }) {
  const published = status === "published";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        published ? "bg-emerald-50 text-emerald-700" : "bg-black/5 text-ink/70"
      }`}
    >
      <span className={`size-1.5 rounded-full ${published ? "bg-emerald-500" : "bg-ink/40"}`} />
      {published ? "Published" : "Draft"}
    </span>
  );
}