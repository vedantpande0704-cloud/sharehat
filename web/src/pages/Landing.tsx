import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { motion, useReducedMotion } from "motion/react"
import { ArrowRightIcon, BriefcaseIcon, CheckIcon, ClockIcon, CodeIcon, FileIcon, LockIcon, PrinterIcon, UserXIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { SiteLayout } from "@/components/sharehat/SiteLayout"
import { LogoMark } from "@/components/sharehat/Logo"
import { HeroDemo } from "@/components/landing/HeroDemo"
import { PastelBackdrop, PrivacyDiagram, StepArtOpen, StepArtScan, StepArtSend, PlatformMarquee } from "@/components/landing/Visuals"
import { cn } from "@/lib/utils"

const faqs = [
  ["What happens if the direct connection is blocked?", "Some networks block direct connections. ShareHat then routes through a relay, which forwards encrypted packets it can’t read. The app tells you when this happens."],
  ["How big can a file be?", "Up to 2 GB per file in the browser. Both devices need to stay open until it finishes."],
  ["Can someone guess my code?", "Codes are random, a room accepts only one other device, and repeated join attempts are rate-limited. Rooms also delete themselves after 30 minutes."],
  ["Do I need to install anything?", "No. Both devices just need a browser. The Chrome extension and Windows app are optional shortcuts."],
]

const trust = [
  { icon: LockIcon, t: "Encrypted in transit" },
  { icon: ClockIcon, t: "Deleted after 30 min" },
  { icon: UserXIcon, t: "No sign-up" },
]

/** Fade-and-rise as a section scrolls in (skipped for reduced motion). */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const reduce = useReducedMotion()
  return (
    <motion.div className={className} initial={reduce ? false : { opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-80px" }} transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  )
}

export default function Landing() {
  const navigate = useNavigate()
  const [code, setCode] = useState("")
  return (
    <SiteLayout>
      {/* ───────────── Hero ───────────── */}
      <section className="relative">
        <PastelBackdrop />
        <div className="relative mx-auto flex max-w-[1200px] flex-wrap items-center gap-12 px-5 pt-8 pb-20 md:px-8 md:pt-12 lg:flex-nowrap">
          <div className="min-w-0 flex-[1_1_420px] lg:w-[470px] lg:flex-none">
            <h1 className="text-[44px] leading-[1.02] font-semibold tracking-[-0.04em] text-balance md:text-[64px]">
              Move anything between your devices.{" "}
              <span className="relative inline-block whitespace-nowrap">
                Keep nothing.
                <svg aria-hidden viewBox="0 0 300 18" className="absolute -bottom-2 left-0 h-3 w-full" preserveAspectRatio="none">
                  <motion.path d="M4 12 C 80 2, 200 2, 296 10" stroke="#A9B6FF" strokeWidth="6" strokeLinecap="round" fill="none" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.5, duration: 0.9 }} />
                </svg>
              </span>
            </h1>
            <p className="mt-7 max-w-[500px] text-lg leading-relaxed text-muted-foreground">
              Pair a phone and a laptop with a 6-character code or a QR scan. Text and files go straight from one device to the other — no account, no install, no copy on a server.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link to="/app">
                  Start a session <ArrowRightIcon />
                </Link>
              </Button>
              <form
                className="flex h-12 items-center gap-1.5 rounded-full bg-white py-1 pr-1 pl-5 shadow-xs"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (code.length >= 3) navigate(`/app?room=${code}`)
                }}
              >
                <label htmlFor="hero-code" className="text-sm whitespace-nowrap text-muted-foreground">
                  Have a code?
                </label>
                <Input
                  id="hero-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase().slice(0, 6))}
                  placeholder="A3F7B2"
                  autoComplete="off"
                  className="tabular h-10 w-[92px] border-0 px-1 tracking-[0.12em] shadow-none focus-visible:ring-0"
                />
                <Button type="submit" variant="secondary" className="bg-periwinkle text-periwinkle-foreground hover:bg-periwinkle/70" disabled={code.length < 3}>
                  Join
                </Button>
              </form>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              {trust.map((x) => (
                <li key={x.t} className="inline-flex items-center gap-2">
                  <x.icon className="size-3.5" aria-hidden /> {x.t}
                </li>
              ))}
            </ul>
          </div>
          <HeroDemo className="min-w-0 flex-[1_1_520px]" />
        </div>
      </section>

      {/* ───────────── Works everywhere (logo-strip style) ───────────── */}
      <section aria-labelledby="platforms" className="overflow-hidden bg-white py-16">
        <h2 id="platforms" className="mb-10 text-center text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">
          The small stuff you keep emailing yourself
        </h2>
        <PlatformMarquee />
      </section>

      {/* ───────────── How it works ───────────── */}
      <section id="how" className="scroll-mt-6">
        <div className="mx-auto max-w-[1200px] px-5 py-24 md:px-8">
          <Reveal>
            <p className="mb-3 text-sm font-medium text-muted-foreground">How it works</p>
            <h2 className="max-w-[640px] text-[34px] leading-tight font-semibold tracking-tight md:text-[44px]">Paired in the time it takes to unlock your phone.</h2>
          </Reveal>
          <ol className="mt-12 grid gap-5 md:grid-cols-3">
            {[
              { t: "Open ShareHat", d: "On the device that has the thing. You get a private room with a code and a QR.", c: "bg-lavender text-lavender-foreground", art: <StepArtOpen /> },
              { t: "Scan or type the code", d: "Point your phone camera at the QR, type six characters, or open a shared link.", c: "bg-sky text-sky-foreground", art: <StepArtScan /> },
              { t: "Send, then end it", d: "Text and files stream device to device. End the session and the room is gone on both.", c: "bg-mint text-mint-foreground", art: <StepArtSend /> },
            ].map((s, i) => (
              <li key={s.t}>
                <Reveal delay={i * 0.1} className={cn("flex h-full flex-col rounded-[28px] p-6 transition-transform duration-300 hover:-translate-y-1", s.c)}>
                  {s.art}
                  <span className="tabular mt-4 text-sm font-semibold opacity-75">0{i + 1}</span>
                  <h3 className="mt-1 text-xl font-semibold">{s.t}</h3>
                  <p className="mt-2 leading-relaxed opacity-90">{s.d}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ───────────── Privacy ───────────── */}
      <section id="privacy" className="scroll-mt-6 bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-14 px-5 py-24 md:px-8">
          <Reveal className="min-w-0 flex-[1_1_380px]">
            <p className="mb-3 text-sm font-medium text-muted-foreground">Private by architecture</p>
            <h2 className="text-[34px] leading-tight font-semibold tracking-tight md:text-[44px]">The server introduces your devices, then steps aside.</h2>
            <p className="mt-5 leading-relaxed text-muted-foreground">ShareHat uses WebRTC, so your data travels on a direct, encrypted channel between the two devices. Our server only helps them find each other.</p>
            <div className="mt-7 grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-muted p-5">
                <p className="text-sm font-semibold">The server sees</p>
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {["A room code", "Connection setup", "When the room expires"].map((x) => (
                    <li key={x} className="flex items-center gap-2">
                      <CheckIcon className="size-3.5" aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl bg-mint p-5 text-mint-foreground">
                <p className="text-sm font-semibold">The server never sees</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {["Your messages", "Your files", "Your clipboard"].map((x) => (
                    <li key={x} className="flex items-center gap-2">
                      <XIcon className="size-3.5" aria-hidden /> {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            <Button asChild variant="link" className="mt-3 px-0">
              <Link to="/privacy">Read the privacy policy</Link>
            </Button>
          </Reveal>
          <Reveal className="bg-shell min-w-0 flex-[1_1_460px] rounded-[32px] p-2" delay={0.1}>
            <PrivacyDiagram />
          </Reveal>
        </div>
      </section>

      {/* ───────────── Moments ───────────── */}
      <section className="mx-auto max-w-[1200px] px-5 py-24 md:px-8">
        <Reveal>
          <p className="mb-3 text-sm font-medium text-muted-foreground">Made for real moments</p>
          <h2 className="max-w-[720px] text-[34px] leading-tight font-semibold tracking-tight md:text-[44px]">When the file is on the wrong device and you have two minutes.</h2>
        </Reveal>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {[
            { icon: BriefcaseIcon, t: "On a locked-down office PC", d: "Get a file from the work computer to your phone before the meeting. Nothing to install, no account to sign in to.", tag: "Browser tab", c: "bg-periwinkle text-periwinkle-foreground" },
            { icon: PrinterIcon, t: "At a cyber café or college lab", d: "Send the document to the shared PC, print it, end the session. The room is deleted and no copy stays behind.", tag: "End session", c: "bg-peach text-peach-foreground" },
            { icon: CodeIcon, t: "At your desk, all day", d: "Links, snippets and screenshots between laptop and phone, one shortcut away.", tag: "Extension + desktop", c: "bg-mint text-mint-foreground" },
          ].map((m, i) => (
            <Reveal key={m.t} delay={i * 0.1}>
              <article className="group flex h-full flex-col gap-4 rounded-[28px] border bg-white p-7 transition-shadow duration-300 hover:shadow-[0_24px_50px_-30px_rgba(17,17,17,.35)]">
                <span className={cn("flex size-12 items-center justify-center rounded-2xl transition-transform duration-300 group-hover:-rotate-6", m.c)}>
                  <m.icon className="size-5" aria-hidden />
                </span>
                <h3 className="text-xl font-semibold">{m.t}</h3>
                <p className="leading-relaxed text-muted-foreground">{m.d}</p>
                <span className="mt-auto inline-flex h-7 w-fit items-center rounded-full bg-muted px-3 text-xs font-medium">{m.tag}</span>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ───────────── Everywhere ───────────── */}
      <section id="everywhere" className="scroll-mt-6 bg-white">
        <div className="mx-auto max-w-[1200px] px-5 py-24 md:px-8">
          <Reveal>
            <h2 className="text-[34px] leading-tight font-semibold tracking-tight md:text-[44px]">One pairing model, wherever you are.</h2>
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            <Reveal>
              <Surface title="Web app" body="Works in any modern browser, including locked-down office PCs. Install it as an app if you like." cta="Open in browser" to="/app" art={<WebArt />} />
            </Reveal>
            <Reveal delay={0.1}>
              <Surface title="Chrome extension" body="Right-click any selection, link or page and send it to your phone without leaving the tab." cta="Get the extension" to="/extension" art={<ExtArt />} />
            </Reveal>
            <Reveal delay={0.2}>
              <Surface
                title="Windows app"
                body={
                  <>
                    Press <kbd className="tabular rounded-md border bg-muted px-1.5 py-0.5 text-xs">Alt + C</kbd> from anywhere. Received text lands straight on your clipboard.
                  </>
                }
                cta="Coming with the next release"
                art={<DesktopArt />}
              />
            </Reveal>
          </div>
        </div>
      </section>

      {/* ───────────── FAQ ───────────── */}
      <section className="mx-auto flex max-w-[1200px] flex-wrap gap-14 px-5 py-24 md:px-8">
        <h2 className="flex-[1_1_300px] text-[34px] font-semibold tracking-tight md:text-[44px]">Questions</h2>
        <Accordion type="single" collapsible defaultValue="q0" className="min-w-0 flex-[2_1_520px] rounded-[28px] bg-white px-6">
          {faqs.map(([q, a], i) => (
            <AccordionItem key={q} value={`q${i}`}>
              <AccordionTrigger className="text-[17px]">{q}</AccordionTrigger>
              <AccordionContent className="text-[15px]">{a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>

      {/* ───────────── CTA ───────────── */}
      <section className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8">
        <div className="relative flex flex-wrap items-center justify-between gap-8 overflow-hidden rounded-[32px] bg-primary px-8 py-16 text-primary-foreground md:px-14">
          <FloatingBits />
          <h2 className="relative max-w-[560px] text-[34px] leading-tight font-semibold tracking-tight md:text-[44px]">Your next transfer is six characters away.</h2>
          <Button asChild size="lg" variant="white" className="relative">
            <Link to="/app">
              Start a session <ArrowRightIcon />
            </Link>
          </Button>
        </div>
      </section>
    </SiteLayout>
  )
}

function Surface({ title, body, cta, to, art }: { title: string; body: React.ReactNode; cta: string; to?: string; art: React.ReactNode }) {
  return (
    <div className="group flex h-full flex-col gap-3 rounded-[28px] border p-3 pb-7">
      <div className="bg-shell relative h-44 overflow-hidden rounded-[22px]">{art}</div>
      <h3 className="mt-3 px-4 text-xl font-semibold">{title}</h3>
      <p className="px-4 leading-relaxed text-muted-foreground">{body}</p>
      {to ? (
        <Link to={to} className="mt-auto px-4 pt-3 text-sm font-medium underline-offset-4 hover:underline">
          {cta} →
        </Link>
      ) : (
        <span className="mt-auto px-4 pt-3 text-sm text-muted-foreground">{cta}</span>
      )}
    </div>
  )
}

/* Mini mockups of each surface (decorative). */
function WebArt() {
  return (
    <div aria-hidden className="absolute inset-x-5 top-5 bottom-0 rounded-t-2xl bg-white p-3 shadow-sm transition-transform duration-500 group-hover:-translate-y-1">
      <div className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-2 rounded-full bg-input" />
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <div className="tabular flex gap-0.5">
          {"A3F7B2".split("").map((c, i) => (
            <span key={i} className="flex h-7 w-4 items-center justify-center rounded bg-muted text-[10px] font-semibold">
              {c}
            </span>
          ))}
        </div>
        <span className="ml-auto inline-flex h-5 items-center gap-1 rounded-full bg-peach px-2 text-[9px] font-medium text-peach-foreground">Waiting</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-1.5">
        <span className="h-12 rounded-lg bg-lavender" />
        <span className="h-12 rounded-lg bg-mint" />
        <span className="h-12 rounded-lg bg-peach" />
      </div>
    </div>
  )
}

function ExtArt() {
  return (
    <div aria-hidden className="absolute inset-0 p-5">
      <div className="rounded-xl bg-white p-3 text-[10px] leading-relaxed text-muted-foreground shadow-sm">
        Designing for the moment the network disappears. <mark className="rounded bg-periwinkle px-0.5 text-periwinkle-foreground">Offline-first design starts by asking what the user still needs</mark> when the server is gone.
      </div>
      <div className="absolute right-5 bottom-4 w-44 rounded-xl bg-white p-1.5 text-[10px] shadow-lg transition-transform duration-500 group-hover:-translate-y-1">
        <span className="block rounded-md px-2 py-1 text-muted-foreground">Copy</span>
        <span className="flex items-center gap-1.5 rounded-md bg-muted px-2 py-1 font-medium">
          <LogoMark className="size-3" /> Send “Offline-first…”
        </span>
        <span className="block rounded-md px-2 py-1 text-muted-foreground">Inspect</span>
      </div>
    </div>
  )
}

function DesktopArt() {
  return (
    <div aria-hidden className="absolute inset-0 p-5">
      <div className="h-full w-3/5 rounded-xl bg-white/80 p-3">
        <span className="block h-2 w-16 rounded bg-input" />
        <span className="tabular mt-3 flex h-7 items-center rounded-md border-2 border-periwinkle-foreground/40 px-2 text-xs font-semibold tracking-[0.25em]">482913</span>
      </div>
      <div className="absolute top-5 right-5 w-28 rounded-xl bg-white p-2 shadow-lg transition-transform duration-500 group-hover:-translate-y-1">
        <span className="block rounded-lg bg-muted px-2 py-1.5 text-[9px]">OTP: 482913</span>
        <span className="mt-1 flex items-center gap-1 text-[8px] text-mint-foreground">
          <CheckIcon className="size-2.5" /> On your clipboard
        </span>
      </div>
      <span className="absolute right-6 bottom-4 flex size-10 items-center justify-center rounded-2xl bg-primary shadow-lg">
        <LogoMark className="size-7" />
      </span>
    </div>
  )
}

function FloatingBits() {
  const reduce = useReducedMotion()
  const bits = [
    { c: "bg-lavender", x: "60%", y: "10%", s: 44 },
    { c: "bg-mint", x: "66%", y: "64%", s: 52 },
    { c: "bg-sky", x: "93%", y: "8%", s: 34 },
    { c: "bg-peach", x: "52%", y: "70%", s: 28 },
  ]
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 max-md:hidden">
      {bits.map((b, i) => (
        <motion.span
          key={i}
          className={cn("absolute flex items-center justify-center rounded-2xl text-foreground/60", b.c)}
          style={{ left: b.x, top: b.y, width: b.s, height: b.s }}
          animate={reduce ? undefined : { y: [0, -10, 0], rotate: [0, i % 2 ? 8 : -8, 0] }}
          transition={{ duration: 4 + i, repeat: Infinity, ease: "easeInOut" }}
        >
          <FileIcon className="size-4" />
        </motion.span>
      ))}
    </div>
  )
}
