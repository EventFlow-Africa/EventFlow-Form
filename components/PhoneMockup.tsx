import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowUp, Check, ChevronDown, Sparkles } from "lucide-react";

const PROMPT = "Create a registration form for my leadership summit";

const FORM_FIELDS = [
  { label: "Full name", placeholder: "Jane Doe", type: "input" },
  { label: "Email address", placeholder: "jane@company.com", type: "input" },
  { label: "Organization", placeholder: "Company name", type: "input" },
  { label: "Ticket type", placeholder: "Select a ticket", type: "select" },
] as const;

type Scene = "typing" | "building" | "form" | "published";

export default function PhoneMockup() {
  const reduce = useReducedMotion();
  const [sceneState, setScene] = useState<Scene>("typing");
  const [typed, setTyped] = useState(0);

  // With reduced motion, just show the finished form
  const scene: Scene = reduce ? "form" : sceneState;

  useEffect(() => {
    if (reduce) return;
    let id: ReturnType<typeof setTimeout>;

    if (scene === "typing") {
      id = setTimeout(
        () => (typed < PROMPT.length ? setTyped(typed + 1) : setScene("building")),
        typed < PROMPT.length ? 45 : 700
      );
    } else if (scene === "building") {
      id = setTimeout(() => setScene("form"), 1800);
    } else if (scene === "form") {
      id = setTimeout(() => setScene("published"), 4200);
    } else {
      id = setTimeout(() => {
        setTyped(0);
        setScene("typing");
      }, 3000);
    }
    return () => clearTimeout(id);
  }, [scene, typed, reduce]);

  return (
    <div className="mx-auto w-[300px] overflow-hidden rounded-[2.25rem] border-[7px] border-[#5b6578] bg-white shadow-xl sm:w-[330px]">
      <div className="flex items-center gap-1.5 border-b border-[#e3e8f0] px-4 py-3 text-xs font-semibold text-[#14246b]">
        <Sparkles className="size-3.5" /> Create with AI
      </div>

      <div className="relative h-[470px]">
        <AnimatePresence mode="wait">
          {/* SCENE 1: typing the prompt */}
          {scene === "typing" && (
            <motion.div
              key="typing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
              className="absolute inset-0 flex flex-col justify-between p-4"
            >
              <div>
                <p className="text-sm font-semibold text-[#0b1437]">What do you want to build?</p>
                <p className="mt-1 text-[11px] text-[#5b6478]">Describe your form in plain words.</p>
              </div>

              <div className="rounded-2xl border-2 border-[#2a55d4]/60 p-3 shadow-sm">
                <div className="min-h-[88px] text-xs leading-relaxed text-[#0b1437]">
                  {PROMPT.slice(0, typed)}
                  <motion.span
                    animate={{ opacity: [1, 0, 1] }}
                    transition={{ duration: 0.9, repeat: Infinity }}
                    className="ml-px inline-block h-[13px] w-[1.5px] translate-y-[2px] bg-[#14246b]"
                  />
                </div>
                <div className="flex justify-end">
                  <span
                    className={`grid size-7 place-items-center rounded-full text-white transition-all duration-300 ${
                      typed === PROMPT.length ? "scale-110 bg-[#2a55d4]" : "bg-[#14246b]/40"
                    }`}
                  >
                    <ArrowUp className="size-3.5" />
                  </span>
                </div>
              </div>
            </motion.div>
          )}

          {/* SCENE 2: AI is building */}
          {scene === "building" && (
            <motion.div
              key="building"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 p-4"
            >
              <div className="flex justify-end">
                <p className="max-w-[85%] rounded-xl rounded-br-sm bg-[#14246b] px-3.5 py-2.5 text-xs font-medium leading-snug text-white">
                  {PROMPT}
                </p>
              </div>

              <p className="mt-4 flex items-center gap-1.5 text-[10px] text-[#5b6478]">
                <Sparkles className="size-3 animate-pulse text-[#2a55d4]" /> Building your form…
              </p>

              <div className="mt-3 space-y-2.5 rounded-xl border border-[#e3e8f0] p-3.5">
                {[70, 100, 100, 100, 55].map((w, i) => (
                  <motion.div
                    key={i}
                    animate={{ opacity: [0.35, 0.9, 0.35] }}
                    transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15 }}
                    style={{ width: `${w}%` }}
                    className="h-6 rounded-md bg-[#e3e8f0]"
                  />
                ))}
              </div>
            </motion.div>
          )}

          {/* SCENE 3 + 4: the finished form, then published */}
          {(scene === "form" || scene === "published") && (
            <motion.div
              key="form"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.4 }}
              className="absolute inset-0 overflow-hidden p-4"
            >
              <p className="text-sm font-semibold text-[#0b1437]">Leadership Summit Registration</p>
              <p className="mt-0.5 text-[10px] text-[#5b6478]">Join us for two days of learning.</p>

              <div className="mt-4 space-y-3">
                {FORM_FIELDS.map((f, i) => (
                  <motion.div
                    key={f.label}
                    initial={reduce ? false : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: reduce ? 0 : 0.15 + i * 0.25, duration: 0.35 }}
                  >
                    <label className="text-[10px] font-semibold text-[#0b1437]">
                      {f.label} <span className="text-[#2a55d4]">*</span>
                    </label>
                    <div className="mt-1 flex items-center justify-between rounded-lg border border-[#d5dbe8] bg-white px-3 py-2 text-[11px] text-[#9aa3b5]">
                      {f.placeholder}
                      {f.type === "select" && <ChevronDown className="size-3.5" />}
                    </div>
                  </motion.div>
                ))}

                <motion.div
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: reduce ? 0 : 1.3 }}
                  className="flex items-center gap-2 text-[10px] text-[#5b6478]"
                >
                  <span className="size-3.5 rounded border border-[#d5dbe8]" />
                  I have dietary requirements
                </motion.div>

                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 8 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: scene === "published" ? [1, 0.95, 1] : 1,
                  }}
                  transition={{ delay: scene === "published" ? 0 : reduce ? 0 : 1.5 }}
                  className="rounded-lg bg-[#14246b] py-2.5 text-center text-xs font-semibold text-white"
                >
                  Register
                </motion.div>
              </div>

              {/* Published toast */}
              <AnimatePresence>
                {scene === "published" && (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-x-4 bottom-4 flex items-center gap-2 rounded-xl bg-[#0b1437] px-3 py-2.5 text-white shadow-lg"
                  >
                    <span className="grid size-5 place-items-center rounded-full bg-emerald-500">
                      <Check className="size-3" />
                    </span>
                    <div className="leading-tight">
                      <p className="text-[11px] font-semibold">Form published</p>
                      <p className="text-[9px] text-white/60">yourapp.com/leadership-summit</p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}