type Point = { label: string; value: number };

export default function BarChart({ data, height = 140 }: { data: Point[]; height?: number }) {
  const max = Math.max(1, ...data.map((d) => d.value));

  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }} role="img" aria-label="Bar chart">
        {data.map((d) => (
          <div key={d.label} className="group relative flex-1" style={{ height: "100%" }}>
            <div
              className="absolute bottom-0 w-full rounded-t bg-[#2a55d4] transition-colors group-hover:bg-[#14246b]"
              style={{ height: `${(d.value / max) * 100}%`, minHeight: d.value > 0 ? 2 : 0 }}
            />
            <span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-[#0b1437] px-1.5 py-0.5 text-[10px] text-white group-hover:block">
              {d.label}: {d.value}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[10px] text-[#5b6478]">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </div>
    </div>
  );
}