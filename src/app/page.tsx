import Link from "next/link";
import { Icon } from "@/components/icons";
import { btn } from "@/components/ui";

const features = [
  {
    icon: "scan",
    title: "AI Damage Scanner",
    description:
      "Photograph a dent, scratch or broken light. Get a structured report that separates what is visible from what is only possible.",
  },
  {
    icon: "chat",
    title: "Personal Car Assistant",
    description:
      "Describe a vibration, noise or warning. The assistant knows your car, your history, and puts safety first.",
  },
  {
    icon: "alert",
    title: "Warning-Light Analysis",
    description: "Snap your instrument cluster to understand an indicator, how urgent it is, and when to stop driving.",
  },
  {
    icon: "map",
    title: "Repair Finder",
    description:
      "An interactive map of real nearby workshops from OpenStreetMap, with distances, filters and directions.",
  },
  {
    icon: "wrench",
    title: "Maintenance & Reminders",
    description: "Log services and invoices, set your own intervals, and see what is upcoming or overdue.",
  },
  {
    icon: "check",
    title: "Repair Verification",
    description: "After a repair, compare before/after evidence and record whether the original problem is really gone.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-black/75 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 md:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-sm font-semibold tracking-[0.18em] sm:text-base">
          <span className="flex h-7 w-7 items-center justify-center rounded-full border border-white text-[10px]">M</span>
          MOTIVE AI
        </Link>
        <nav className="flex items-center gap-2">
          <Link href="/login" className={btn("ghost", "sm")}>
            Sign in
          </Link>
          <Link href="/signup" className={btn("primary", "sm")}>
            Get started
          </Link>
        </nav>
        </div>
      </header>

      <main>
        <section className="relative isolate overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_50%_at_20%_0%,rgba(255,255,255,0.10),transparent_70%)]" />
          <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:64px_64px] [mask-image:radial-gradient(70%_60%_at_30%_10%,black,transparent)]" />
          <div className="mx-auto max-w-6xl px-5 pb-20 pt-16 md:px-8 md:pt-28">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.03] px-3 py-1 text-[11px] uppercase tracking-[0.25em] text-white/60">
            <span className="h-1.5 w-1.5 rounded-full bg-white" />
            Your Intelligent Personal Car Assistant
          </p>
          <h1 className="mt-6 max-w-4xl text-balance text-5xl font-semibold leading-[1.05] tracking-tight md:text-7xl">
            Understand your car.
            <br />
            <span className="text-white/45">Before it becomes a problem.</span>
          </h1>
          <p className="mt-6 max-w-xl text-base leading-7 text-white/60">
            Motive AI helps you analyse visible damage, make sense of symptoms and warning lights, keep a complete health
            history, and find real repair services nearby.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/signup" className={btn("primary")}>
              Create free account <Icon name="arrow" className="h-4 w-4" />
            </Link>
            <Link href="/login" className={btn("secondary")}>
              I already have an account
            </Link>
          </div>
          </div>
        </section>

        <section className="border-t border-white/10">
          <div className="mx-auto grid max-w-6xl gap-px bg-white/10 md:grid-cols-3">
            {features.map((f) => (
              <div key={f.title} className="group bg-black p-8 transition-colors duration-300 hover:bg-neutral-950 md:p-10">
                <div className="flex h-11 w-11 items-center justify-center rounded-full border border-white/25 transition-colors duration-300 group-hover:border-white group-hover:bg-white group-hover:text-black">
                  <Icon name={f.icon} />
                </div>
                <h2 className="mt-6 text-lg font-medium">{f.title}</h2>
                <p className="mt-2 text-sm leading-6 text-white/55">{f.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8">
          <div className="grid gap-8 md:grid-cols-2">
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Honest by design.</h2>
              <p className="mt-4 text-sm leading-7 text-white/60">
                AI can be wrong. Motive AI labels uncertainty, never invents repair prices, workshops or ratings, and
                never claims to diagnose an internal mechanical fault from an exterior photo. For brakes, steering,
                smoke, fuel leaks or overheating, it tells you to stop and get professional help first.
              </p>
            </div>
            <div>
              <h2 className="text-3xl font-semibold tracking-tight">Private by default.</h2>
              <p className="mt-4 text-sm leading-7 text-white/60">
                Every vehicle, report, photo and conversation is protected by database Row Level Security and private
                storage — only you can access your data.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-8 text-xs text-white/40 md:flex-row md:justify-between md:px-8">
          <p>Motive AI — B.Tech Open Innovation project.</p>
          <p>Guidance only. Always consult a qualified mechanic for safety-critical issues.</p>
        </div>
      </footer>
    </div>
  );
}
