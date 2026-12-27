import { useEffect, useState } from "react";
import { Check, Loader2, Wifi } from "lucide-react";

const STAGES = ["Choose a plan", "Enter M-Pesa PIN", "Online"] as const;

/** A customer's purchase, played once: pick a plan, approve the prompt, get online. */
export function LandingPhone() {
  const [stage, setStage] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStage(2);
      return;
    }
    setStage(0);
    const timers = [
      window.setTimeout(() => setStage(1), 1800),
      window.setTimeout(() => setStage(2), 4400),
    ];
    return () => timers.forEach(window.clearTimeout);
  }, [run]);

  return (
    <figure className="mx-auto w-full max-w-[19rem]">
      <div className="rounded-[2.4rem] border border-white/15 bg-[#050b1a] p-2.5 shadow-[0_40px_90px_-30px_rgba(37,99,235,0.65)]">
        <div className="flex h-[27rem] flex-col rounded-[1.9rem] bg-white p-5 text-[#101828]">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <Wifi className="h-4 w-4 text-[#2563eb]" aria-hidden="true" />
            Your Wi-Fi portal
          </p>

          {stage === 0 && (
            <div className="mt-6 space-y-2.5">
              {[
                ["1 hour", "KES 10"],
                ["24 hours", "KES 50"],
                ["7 days", "KES 300"],
              ].map(([name, price], index) => (
                <div
                  key={name}
                  className={`flex items-center justify-between rounded-xl border p-3.5 text-sm ${
                    index === 1 ? "border-[#2563eb] bg-[#eef4ff]" : "border-[#e3e8f2]"
                  }`}
                >
                  <span className="font-medium">{name}</span>
                  <span className="font-semibold tabular-nums">{price}</span>
                </div>
              ))}
              <div className="rounded-xl bg-[#1d4ed8] py-3 text-center text-sm font-semibold text-white">
                Pay with M-Pesa
              </div>
            </div>
          )}

          {stage === 1 && (
            <div className="my-auto rounded-2xl border border-[#d8e0ee] bg-[#f6f8fc] p-4 text-center">
              <p className="text-sm font-semibold">M-Pesa</p>
              <p className="mt-2 text-sm text-[#4b5870]">Pay KES 50 to your Wi-Fi provider?</p>
              <p className="mt-3 text-2xl tracking-[0.4em]" aria-label="PIN hidden">
                ••••
              </p>
              <Loader2 className="mx-auto mt-3 h-5 w-5 animate-spin text-[#2563eb]" />
            </div>
          )}

          {stage === 2 && (
            <div className="my-auto text-center">
              <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-[#dcfce7] text-[#15803d]">
                <Check className="h-8 w-8" aria-hidden="true" />
              </span>
              <p className="mt-4 text-xl font-semibold">You’re online</p>
              <p className="mt-1 text-sm text-[#4b5870]">24 hours, paid KES 50</p>
            </div>
          )}
        </div>
      </div>
      <figcaption className="mt-4 flex items-center justify-center gap-3 text-xs text-white/60">
        {STAGES.map((label, index) => (
          <span key={label} className={index === stage ? "font-semibold text-white" : ""}>
            {label}
          </span>
        ))}
        <button
          type="button"
          onClick={() => setRun((value) => value + 1)}
          className="underline underline-offset-4 hover:text-white"
        >
          Replay
        </button>
      </figcaption>
    </figure>
  );
}
