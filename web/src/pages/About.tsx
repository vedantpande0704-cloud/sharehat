import { useEffect, useRef } from "react"
import { Link } from "react-router-dom"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { MotionPathPlugin } from "gsap/MotionPathPlugin"
import { useGSAP } from "@gsap/react"
import { ArrowRightIcon, ArrowUpIcon, BarChart3Icon, BellRingIcon, CheckIcon, KeyRoundIcon, LaptopIcon, LockKeyholeIcon, MonitorIcon, PlayIcon, RefreshCwIcon, ShieldCheckIcon, SmartphoneIcon, TabletIcon, XIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/sharehat/Logo"
import { Avatar } from "@/components/sharehat/Avatar"
import { FileTypeIcon } from "@/components/sharehat/FileTypeIcon"
import { shapePath, type ShapeName } from "@/components/sharehat/Shapes"
import type { Animal, Profile } from "@/lib/identity"
import { cn } from "@/lib/utils"
import { track } from "@/lib/track"
import { COMPARE, DEFINITION, FACTS, FAQ, SEO, STEPS, USE_CASES } from "./about/content"

if (typeof window !== "undefined") gsap.registerPlugin(useGSAP, ScrollTrigger, MotionPathPlugin)

const p = (name: string, animal: Animal, bg: string): Profile => ({ name, animal, bg })
const CAST = [
  p("Mango Raccoon", "raccoon", "#FFD98A"),
  p("Peach Ibex", "ibex", "#FFD5C2"),
  p("Berry Lion", "lion", "#E2D3FF"),
  p("Kiwi Pug", "pug", "#CFE9A8"),
  p("Lime Fox", "fox", "#DDF3B8"),
  p("Plum Panda", "panda", "#EBCDF2"),
  p("Cherry Bear", "bear", "#FFCDD3"),
  p("Melon Gazelle", "gazelle", "#CFF0DA"),
  p("Papaya Shiba", "shiba", "#FFDFB5"),
  p("Coconut Llama", "llama", "#EDE0CF"),
  p("Blueberry Labrador", "labrador", "#D3E3FF"),
  p("Lychee Buffalo", "buffalo", "#FCE1E8"),
]
const FILES = ["Report.pdf", "Pitch.pptx", "Budget.xlsx", "Photo.webp", "Logo.svg", "Clip.mov", "Song.mp3", "app.js", "data.json", "Archive.zip", "Notes.docx", "styles.css", "index.html", "query.sql", "feed.xml", "Main.java", "Setup.exe", "App.dmg", "Backup.rar", "readme.txt", "Selfie.png", "Video.mp4", "Meme.gif", "Scan.tiff"]

function Blob({ shape, className }: { shape: ShapeName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden data-spin className={cn("pointer-events-none absolute", className)}>
      <path d={shapePath(shape)} fill="currentColor" />
    </svg>
  )
}

function Sticker({ children, className, tone = "bg-white" }: { children: React.ReactNode; className?: string; tone?: string }) {
  return (
    <span data-sticker className={cn("absolute z-20 inline-flex", className)}>
      <span data-float className={cn("inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold shadow-[0_8px_24px_-10px_rgba(17,17,17,.35)] ring-1 ring-black/5 md:text-sm", tone)}>{children}</span>
    </span>
  )
}

/** Laptop + phone with files flying between them on a dashed arc. */
function HeroStage() {
  return (
    <div className="relative mx-auto h-[380px] w-full max-w-[640px] sm:h-[460px]" role="img" aria-label="A phone and a laptop connected by ShareHat, with a PDF, a photo and a ZIP file flying between them">
      <Blob shape="cookie" className="top-6 left-[8%] size-56 text-lavender sm:size-72" />
      <Blob shape="flower" className="right-[2%] bottom-4 size-44 text-mint sm:size-56" />

      {/* Laptop */}
      <div data-device className="absolute top-[14%] left-0 z-10 w-[70%]">
        <div className="rounded-[18px] bg-[#111] p-2 shadow-[0_30px_60px_-24px_rgba(17,17,17,.45)]">
          <div className="flex aspect-[16/10] flex-col gap-2 overflow-hidden rounded-[11px] bg-white p-3">
            <div className="flex items-center gap-2 border-b pb-2">
              <Avatar profile={CAST[0]} size={22} />
              <div className="leading-tight">
                <p className="text-[11px] font-semibold">Mango Raccoon</p>
                <p className="text-[9px] font-medium text-lavender-foreground">typing…</p>
              </div>
              <span className="ml-auto rounded-full bg-mint px-2 py-0.5 text-[9px] font-semibold text-mint-foreground">Connected</span>
            </div>
            <span className="w-fit rounded-2xl rounded-bl-md bg-muted px-2.5 py-1.5 text-[10px]">sending the OTP rn</span>
            <span className="w-fit rounded-2xl rounded-bl-md bg-muted px-2.5 py-1.5 text-[10px] font-semibold tracking-widest">482 913</span>
            <span className="flex w-fit items-center gap-2 self-end rounded-2xl rounded-br-md bg-sky px-2 py-1.5 text-[10px] text-sky-foreground">
              <FileTypeIcon name="Report.pdf" size={20} /> Report.pdf · Sent
            </span>
          </div>
        </div>
        <div className="mx-auto h-2.5 w-[108%] -translate-x-[3.7%] rounded-b-xl bg-[#d9dcdf]" />
      </div>

      {/* Phone */}
      <div data-device className="absolute right-[2%] bottom-[2%] z-10 w-[29%] min-w-[118px]">
        <div className="rounded-[30px] bg-[#111] p-1.5 shadow-[0_30px_60px_-24px_rgba(17,17,17,.45)]">
          <div className="flex aspect-[9/18] flex-col items-center gap-2 overflow-hidden rounded-[24px] bg-white p-2.5 pt-5">
            <Avatar profile={CAST[1]} size={34} />
            <p className="text-[10px] font-semibold">Peach Ibex</p>
            <div className="tabular grid w-full grid-cols-3 gap-1">
              {"A3F7B2".split("").map((c, i) => (
                <span key={i} className="flex h-6 items-center justify-center rounded-md bg-muted text-[11px] font-semibold">
                  {c}
                </span>
              ))}
            </div>
            <span className="mt-auto flex w-full items-center justify-center gap-1 rounded-full bg-[#111] py-1.5 text-[9px] font-semibold text-white">Send</span>
          </div>
        </div>
      </div>

      {/* Flight path + files */}
      <svg className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible" viewBox="0 0 640 460" preserveAspectRatio="none" aria-hidden>
        <path id="flight" d="M520 330 C 470 90, 300 40, 170 150" fill="none" stroke="#111" strokeOpacity=".25" strokeWidth="2" strokeDasharray="4 8" strokeLinecap="round" />
      </svg>
      {["Selfie.png", "Report.pdf", "Archive.zip"].map((f) => (
        <span key={f} data-fly className="absolute top-0 left-0 z-30 flex items-center gap-1.5 rounded-full bg-white py-1 pr-3 pl-1 text-[11px] font-semibold opacity-0 shadow-[0_10px_24px_-10px_rgba(17,17,17,.4)]">
          <FileTypeIcon name={f} size={22} /> {f}
        </span>
      ))}

      <Sticker className="top-0 right-[18%] -rotate-6" tone="bg-peach text-peach-foreground">no app needed</Sticker>
      <Sticker className="top-[52%] -left-1 rotate-6 sm:-left-4" tone="bg-[#111] text-white">
        <LockKeyholeIcon className="size-3.5" /> encrypted in transit
      </Sticker>
      <Sticker className="right-[30%] bottom-0 -rotate-3" tone="bg-lavender text-lavender-foreground">deletes in 30 min</Sticker>
    </div>
  )
}

function Section({ id, eyebrow, title, sub, children, className }: { id?: string; eyebrow?: string; title: React.ReactNode; sub?: string; children: React.ReactNode; className?: string }) {
  return (
    <section id={id} className={cn("mx-auto w-full max-w-6xl scroll-mt-24 px-5 py-16 md:px-8 md:py-24", className)}>
      <div data-reveal className="mx-auto mb-10 max-w-2xl text-center md:mb-14">
        <h2 className="text-[32px] leading-[1.05] font-semibold tracking-tight text-balance md:text-5xl">{title}</h2>
        {sub && <p className="mt-4 text-base text-muted-foreground text-pretty md:text-lg">{sub}</p>}
      </div>
      {children}
    </section>
  )
}

export default function About() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = SEO.title
  }, [])

  useGSAP(
    () => {
      const mm = gsap.matchMedia()
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        // Hero entrance
        const tl = gsap.timeline({ defaults: { ease: "power3.out" } })
        tl.from("[data-word]", { yPercent: 110, opacity: 0, stagger: 0.05, duration: 0.8 })
          .from("[data-hero-sub]", { y: 18, opacity: 0, duration: 0.6 }, "-=0.45")
          .fromTo("[data-hero-cta] > *", { y: 18, opacity: 0, transition: "none" }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.5, clearProps: "transform,opacity,transition" }, "-=0.35")
          .from("[data-device]", { y: 70, opacity: 0, rotate: (i: number) => (i ? 10 : -6), stagger: 0.12, duration: 0.9, ease: "back.out(1.5)" }, "-=0.6")
          .from("[data-sticker]", { scale: 0, rotate: -25, stagger: 0.08, duration: 0.6, ease: "back.out(2.4)" }, "-=0.45")

        gsap.utils.toArray<HTMLElement>("[data-float]").forEach((el, i) => gsap.to(el, { y: "+=9", rotate: i % 2 ? 3 : -3, yoyo: true, repeat: -1, duration: 1.8 + i * 0.35, ease: "sine.inOut" }))
        gsap.to("[data-spin]", { rotate: 360, repeat: -1, duration: 30, ease: "none", transformOrigin: "50% 50%" })

        // Files fly phone → laptop along the dashed arc
        gsap.utils.toArray<HTMLElement>("[data-fly]").forEach((el, i) => {
          gsap
            .timeline({ repeat: -1, delay: 1.4 + i * 1.15, repeatDelay: 0.25 })
            .set(el, { opacity: 0, scale: 0.6 })
            .to(el, { opacity: 1, scale: 1, duration: 0.3 })
            .to(el, { motionPath: { path: "#flight", align: "#flight", alignOrigin: [0.5, 0.5] }, duration: 2.6, ease: "power1.inOut" }, 0)
            .to(el, { opacity: 0, scale: 0.7, duration: 0.3 }, 2.35)
        })

        // Use-case marquee, two rows in opposite directions
        gsap.utils.toArray<HTMLElement>("[data-marquee]").forEach((el, i) => {
          gsap.fromTo(el, { xPercent: i ? -50 : 0 }, { xPercent: i ? 0 : -50, repeat: -1, duration: 38, ease: "none" })
        })

        // Scroll reveals
        gsap.set("[data-reveal]", { opacity: 0, y: 42 })
        ScrollTrigger.batch("[data-reveal]", {
          start: "top 88%",
          once: true,
          onEnter: (els) => gsap.to(els, { opacity: 1, y: 0, stagger: 0.1, duration: 0.8, ease: "power3.out", overwrite: true }),
        })

        // Step cards tilt in
        gsap.fromTo("[data-step]", { y: 80, rotate: (i: number) => [-6, 4, -3][i] ?? 0, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, stagger: 0.15, duration: 0.9, ease: "back.out(1.3)", clearProps: "transform,opacity", scrollTrigger: { trigger: "#how", start: "top 70%" } })

        // File wall pops from the centre
        gsap.fromTo(
          "[data-file]",
          { scale: 0, opacity: 0, transition: "none" },
          { scale: 1, opacity: 1, stagger: { each: 0.035, from: "center", grid: "auto" }, duration: 0.5, ease: "back.out(2.2)", clearProps: "transform,opacity,transition", scrollTrigger: { trigger: "[data-filewall]", start: "top 80%" } }
        )

        // Bento cards
        gsap.fromTo("[data-bento]", { y: 60, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, stagger: 0.08, duration: 0.8, ease: "power3.out", clearProps: "transform,opacity", scrollTrigger: { trigger: "#features", start: "top 70%" } })

        // Fact counters
        gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el) => {
          gsap.from(el, { textContent: 0, snap: { textContent: 1 }, duration: 1.4, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 90%" } })
        })

        // Avatar parade drifts with scroll
        gsap.to("[data-parade]", { xPercent: -28, ease: "none", scrollTrigger: { trigger: "[data-parade-wrap]", start: "top bottom", end: "bottom top", scrub: 0.6 } })
        gsap.utils.toArray<HTMLElement>("[data-parade] > *").forEach((el, i) => gsap.to(el, { y: i % 2 ? -10 : 10, yoyo: true, repeat: -1, duration: 2 + (i % 3) * 0.4, ease: "sine.inOut" }))

        // Final CTA
        gsap.from("[data-cta-card]", { scale: 0.9, opacity: 0, duration: 0.9, ease: "back.out(1.4)", scrollTrigger: { trigger: "[data-cta-card]", start: "top 85%" } })
      })
      return () => mm.revert()
    },
    { scope: root }
  )

  const words = ["Send", "anything."]

  return (
    <div ref={root} className="min-h-dvh overflow-x-clip bg-page text-foreground">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>

      {/* Nav */}
      <header className="sticky top-0 z-40 border-b border-black/5 bg-page/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 md:px-8">
          <Link to="/about" aria-label="ShareHat, about">
            <Logo />
          </Link>
          <nav aria-label="Page" className="flex items-center gap-1 text-sm md:gap-6">
            <a href="#how" className="hidden text-muted-foreground hover:text-foreground md:inline">How it works</a>
            <a href="#features" className="hidden text-muted-foreground hover:text-foreground md:inline">Features</a>
            <a href="#faq" className="hidden text-muted-foreground hover:text-foreground md:inline">FAQ</a>
            <Button asChild>
              <Link to="/" onClick={() => track("landing-cta")}>Open ShareHat</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main id="main">
        {/* Hero */}
        <section className="mx-auto grid w-full max-w-6xl items-center gap-10 px-5 pt-10 pb-6 md:px-8 md:pt-16 lg:grid-cols-[1fr_1.05fr]">
          <div className="text-center lg:text-left">
            <h1 className="text-[64px] leading-[0.92] font-semibold tracking-[-0.05em] sm:text-[84px] lg:text-[104px]">
              {words.map((w) => (
                <span key={w}>
                  <span className="inline-block overflow-hidden pb-[0.2em] -mb-[0.2em] align-bottom">
                    <span data-word className="inline-block">{w}</span>
                  </span>{" "}
                </span>
              ))}
              <span className="mt-3 block text-[0.42em] leading-none tracking-[-0.03em] whitespace-nowrap">
                {["No", "app.", "No", "login."].map((w, i) => (
                  <span key={i}>
                    <span className="inline-block overflow-hidden pb-[0.2em] -mb-[0.2em] align-bottom">
                      <span data-word className="inline-block text-muted-foreground">{w}</span>
                    </span>{i < 3 ? " " : ""}
                  </span>
                ))}
              </span>
            </h1>
            <p data-hero-sub className="mx-auto mt-6 max-w-xl text-lg text-pretty text-muted-foreground lg:mx-0">
              {DEFINITION}
            </p>
            <div data-hero-cta className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Button asChild size="lg" className="h-13 px-7 text-base">
                <Link to="/" onClick={() => track("landing-cta")}>
                  Start sharing, it’s free <ArrowRightIcon />
                </Link>
              </Button>
              <Button asChild size="lg" variant="white" className="h-13 px-7 text-base">
                <a href="#how">See how it works</a>
              </Button>
            </div>
          </div>
          <HeroStage />
        </section>

        {/* Marquee */}
        <section aria-label="What people use ShareHat for" className="space-y-3 overflow-hidden py-10">
          {[USE_CASES, [...USE_CASES].reverse()].map((row, r) => (
            <div key={r} className="flex w-max" data-marquee>
              {[...row, ...row].map((u, i) => (
                <span key={i} aria-hidden={i >= row.length || undefined} className="mr-3 inline-flex items-center gap-2 rounded-full border border-foreground/20 py-2 pr-5 pl-2.5 text-sm font-medium whitespace-nowrap">
                  <FileTypeIcon name={u.file} size={24} className="opacity-80 grayscale" />
                  {u.title}
                </span>
              ))}
            </div>
          ))}
        </section>

        {/* Facts */}
        <section aria-label="ShareHat in numbers" className="mx-auto max-w-6xl px-5 md:px-8">
          <dl className="grid grid-cols-2 gap-3 rounded-[32px] bg-[#111] p-4 text-white md:grid-cols-4 md:p-6">
            {FACTS.map((f) => (
              <div key={f.label} data-reveal className="rounded-3xl bg-white/[0.06] p-5">
                <dt className="sr-only">{f.label}</dt>
                <dd>
                  <span className="tabular text-5xl font-semibold tracking-tight md:text-6xl">
                    <span data-count>{f.value}</span>
                    <span className="ml-1 text-xl text-white/60 md:text-2xl">{f.unit}</span>
                  </span>
                  <span className="mt-2 block text-sm text-white/70">{f.label}</span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* How it works */}
        <Section id="how" eyebrow="How it works" title="Three steps. Like, actually three." sub="No cables, no email-to-self, no logging into your account on a stranger’s PC.">
          <ol className="grid gap-5 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.name} data-step className={cn("relative flex flex-col gap-5 overflow-hidden rounded-[28px] p-6", ["bg-lavender", "bg-mint", "bg-peach"][i])}>
                <span className="tabular text-6xl font-semibold tracking-tighter opacity-20">0{i + 1}</span>
                <div className="flex h-36 items-center justify-center rounded-3xl bg-white/70">
                  {i === 0 && (
                    <div className="w-[85%] rounded-xl bg-white p-2 shadow-sm">
                      <div className="mb-2 flex gap-1">
                        <span className="size-2 rounded-full bg-[#ff5f57]" />
                        <span className="size-2 rounded-full bg-[#febc2e]" />
                        <span className="size-2 rounded-full bg-[#28c840]" />
                      </div>
                      <div className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium">sharehat.in</div>
                    </div>
                  )}
                  {i === 1 && (
                    <div className="tabular flex gap-1.5">
                      {"A3F7B2".split("").map((c, k) => (
                        <span key={k} className={cn("flex h-12 w-9 items-center justify-center rounded-xl bg-white text-xl font-semibold shadow-sm", k === 3 && "ml-2")}>
                          {c}
                        </span>
                      ))}
                    </div>
                  )}
                  {i === 2 && (
                    <div className="flex flex-col items-end gap-2">
                      <span className="rounded-2xl rounded-br-md bg-[#111] px-3 py-2 text-sm text-white">here’s the deck ✓✓</span>
                      <span className="flex items-center gap-2 rounded-2xl rounded-br-md bg-white px-2.5 py-2 text-sm font-medium shadow-sm">
                        <FileTypeIcon name="pitch.pptx" size={26} /> pitch.pptx
                      </span>
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-xl font-semibold tracking-tight">{s.name}</h3>
                  <p className="mt-1 text-[15px] opacity-80">{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Section>

        {/* File wall */}
        <Section eyebrow="Any file" title="If it’s a file, it fits." sub="PDFs, photos, videos, ZIPs, decks, code. Up to 2 GB each, sent straight across.">
          <ul data-filewall className="mx-auto grid max-w-4xl grid-cols-4 gap-3 sm:grid-cols-6 md:grid-cols-8" aria-label="Supported file types">
            {FILES.map((f, i) => (
              <li key={f} data-file className={cn("flex aspect-square flex-col items-center justify-center gap-1.5 rounded-3xl bg-white shadow-xs transition-transform hover:-translate-y-1 hover:rotate-2", i % 5 === 0 && "bg-lavender", i % 7 === 0 && "bg-mint")}>
                <FileTypeIcon name={f} size={40} />
                <span className="max-w-[90%] truncate text-[10px] font-medium text-muted-foreground">{f}</span>
              </li>
            ))}
          </ul>
        </Section>

        {/* Features bento */}
        <Section id="features" eyebrow="Features" title="Small app. Big main-character energy." sub="Everything you’d expect from a chat app, for moving stuff between your own devices.">
          <div className="grid auto-rows-[minmax(220px,auto)] gap-4 md:grid-cols-3">
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-white p-6 md:col-span-2">
              <div className="flex flex-col gap-2.5">
                <span className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-muted px-3.5 py-2.5" aria-hidden>
                  {[0, 1, 2].map((d) => (
                    <span key={d} className="size-2 animate-bounce rounded-full bg-muted-foreground" style={{ animationDelay: `${d * 120}ms` }} />
                  ))}
                </span>
                <span className="w-fit rounded-2xl rounded-bl-md bg-muted px-3.5 py-2 text-sm">ok sending the boarding pass</span>
                <span className="flex w-fit items-center gap-1.5 self-end rounded-2xl rounded-br-md bg-[#111] px-3.5 py-2 text-sm text-white">
                  got it <span className="text-[#6CB8FF]">✓✓</span>
                </span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Typing, seen, copied, saved</h3>
                <p className="mt-1 text-muted-foreground">Live “typing…”, blue ticks when they’ve seen it, and a tag when they copy or save what you sent.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-lavender p-6 text-lavender-foreground">
              <div className="flex -space-x-3">
                {CAST.slice(0, 5).map((c) => (
                  <Avatar key={c.name} profile={c} size={52} ring />
                ))}
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">A fun alter ego, every time</h3>
                <p className="mt-1 opacity-80">You’re “Mango Raccoon” today. No usernames, no profiles to set up.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-mint p-6 text-mint-foreground">
              <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-3 text-sm font-medium">
                <RefreshCwIcon className="size-4" /> Reconnecting to Peach Ibex…
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Reconnects itself</h3>
                <p className="mt-1 opacity-80">Phone went to sleep? It picks up with the same device, chat intact.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-[#111] p-6 text-white">
              <div className="flex items-center gap-3">
                <LockKeyholeIcon className="size-8" />
                <span className="tabular rounded-full bg-white/10 px-3 py-1 text-sm">29:59 left</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Nothing stored. Ever.</h3>
                <p className="mt-1 text-white/70">Files go device to device, encrypted in transit. The room self-destructs after 30 minutes.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-peach p-6 text-peach-foreground">
              <div className="flex items-end gap-3" aria-hidden>
                <SmartphoneIcon className="size-8" />
                <TabletIcon className="size-10" />
                <LaptopIcon className="size-12" />
                <MonitorIcon className="size-14" />
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">iPhone ↔ Windows ↔ Android ↔ Mac</h3>
                <p className="mt-1 opacity-80">Any two devices with a browser. Different Wi-Fi or mobile data is fine.</p>
              </div>
            </article>
          </div>
        </Section>


        {/* More than files */}
        <Section id="more" eyebrow="More than files" title="Built for the group chat, too." sub="Passwords that vanish, rooms for five, voice notes, doodles and polls. Still no app, still no login.">
          <div className="grid auto-rows-[minmax(220px,auto)] gap-4 md:grid-cols-3">
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-[#111] p-6 text-white">
              <div className="flex flex-col gap-2.5" aria-hidden>
                <span className="flex w-fit items-center gap-2 rounded-2xl rounded-bl-md bg-white/10 px-3.5 py-2.5 text-sm">
                  <KeyRoundIcon className="size-4" /> Secret · tap to reveal
                </span>
                <span className="tabular flex gap-1.5">
                  {"482913".split("").map((c, k) => (
                    <span key={k} className={cn("flex h-10 w-8 items-center justify-center rounded-lg bg-white text-lg font-semibold text-[#111]", k === 3 && "ml-1.5")}>{c}</span>
                  ))}
                </span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Passwords that self-destruct</h3>
                <p className="mt-1 text-white/70">Send a password or PIN that disappears 30 seconds after it’s opened. OTPs get spotted and shown as a one-tap Copy card.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-white p-6 md:col-span-2">
              <div className="grid items-center gap-4 sm:grid-cols-[auto_1fr]" aria-hidden>
                <div className="flex flex-col gap-2">
                  <div className="flex -space-x-3">
                    {CAST.slice(2, 7).map((c) => (
                      <Avatar key={c.name} profile={c} size={48} ring />
                    ))}
                  </div>
                  <span className="text-sm font-semibold">Group · 5 of 5</span>
                </div>
                <div className="flex flex-col gap-1.5 rounded-2xl bg-lavender p-3 text-sm text-lavender-foreground">
                  <span className="flex items-center gap-1.5 text-xs font-semibold"><BarChart3Icon className="size-3.5" /> Poll · Where should we eat?</span>
                  {[["Biryani", 60], ["Pizza", 40]].map(([o, v]) => (
                    <span key={o} className="relative overflow-hidden rounded-lg bg-white/70 px-2.5 py-1.5 font-medium">
                      <span className="absolute inset-y-0 left-0 bg-lavender-foreground/15" style={{ width: `${v}%` }} />
                      <span className="relative flex justify-between">{o}<span className="tabular">{v}%</span></span>
                    </span>
                  ))}
                </div>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Rooms for up to five, with polls</h3>
                <p className="mt-1 text-muted-foreground">Turn any session into a group. Everyone gets every message and file, the host can lock the room, and a quick poll settles the dinner debate.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-mint p-6 text-mint-foreground">
              <div className="flex items-center gap-3 rounded-2xl bg-white/70 p-2.5" aria-hidden>
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#111] text-white"><PlayIcon className="ml-0.5 size-4" fill="currentColor" /></span>
                <span className="flex h-7 flex-1 items-center gap-[2px]">
                  {[0.4, 0.7, 0.5, 0.9, 0.6, 1, 0.5, 0.8, 0.4, 0.7, 0.9, 0.5, 0.3, 0.6, 0.8, 0.5, 0.4].map((v, i) => (
                    <span key={i} className={cn("w-[3px] flex-1 rounded-full", i < 7 ? "bg-[#111]" : "bg-black/20")} style={{ height: `${v * 100}%` }} />
                  ))}
                </span>
                <span className="tabular text-xs">0:12</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Voice notes</h3>
                <p className="mt-1 opacity-80">Tap the mic, talk, send. Plays right in the chat.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-peach p-6 text-peach-foreground">
              <div className="rounded-2xl bg-white p-2" aria-hidden>
                <svg viewBox="0 0 200 80" className="h-20 w-full">
                  <path d="M10 60 C 40 5, 70 5, 95 40 S 150 75, 190 20" fill="none" stroke="#3e3480" strokeWidth="6" strokeLinecap="round" />
                  <circle cx="120" cy="52" r="16" fill="none" stroke="#c98a1a" strokeWidth="5" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Doodle pad</h3>
                <p className="mt-1 opacity-80">Sketch a map, circle a thing, sign your name. It sends as a picture.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-sky p-6 text-sky-foreground">
              <div className="flex flex-col items-start gap-1" aria-hidden>
                <span className="rounded-2xl rounded-bl-md bg-white/80 px-3.5 py-2 text-sm text-foreground">landed safe!</span>
                <span className="flex gap-1">
                  {["❤️ 2", "🔥 1"].map((e) => (
                    <span key={e} className="rounded-full bg-white px-2 py-0.5 text-xs font-medium shadow-xs">{e}</span>
                  ))}
                </span>
                <span className="mt-2 flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-xs font-medium"><BellRingIcon className="size-3.5" /> You nudged Peach Ibex</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Reactions and nudges</h3>
                <p className="mt-1 opacity-80">Double-tap to heart. Nudge to shake their screen when they’ve gone quiet.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-white p-6">
              <div className="flex items-center gap-3 rounded-2xl bg-mint p-2.5 text-mint-foreground" aria-hidden>
                <Avatar profile={CAST[1]} size={36} />
                <span className="min-w-0 flex-1 leading-tight">
                  <span className="block truncate text-sm font-semibold text-foreground">{CAST[1].name}</span>
                  <span className="block text-xs">Online now</span>
                </span>
                <span className="rounded-full bg-[#111] px-3 py-1.5 text-xs font-medium text-white">Connect</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Your devices, one tap</h3>
                <p className="mt-1 text-muted-foreground">Remember your laptop once. Next time it shows up online and connects without a code.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-lavender p-6 text-lavender-foreground">
              <div className="flex flex-col gap-2 rounded-2xl bg-white/70 p-3" aria-hidden>
                <span className="flex items-center gap-2 text-sm font-semibold"><FileTypeIcon name="trip.mov" size={28} /> trip.mov</span>
                <span className="h-1.5 overflow-hidden rounded-full bg-lavender-foreground/15"><span className="block h-full w-[46%] rounded-full bg-lavender-foreground" /></span>
                <span className="text-xs">Paused at 46% · continues when you reconnect</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Big files pick up where they stopped</h3>
                <p className="mt-1 opacity-80">Lost the signal mid-transfer? It carries on from the same byte, not from zero.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-6 rounded-[28px] bg-mint p-6 text-mint-foreground">
              <div className="relative flex h-24 items-end justify-center" aria-hidden>
                <span className="absolute top-0 flex -rotate-6 items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-medium text-foreground opacity-60 shadow-sm"><FileTypeIcon name="pitch.pptx" size={22} /> pitch.pptx</span>
                <ArrowUpIcon className="absolute top-9 size-5" />
                <span className="flex items-center gap-2 rounded-2xl bg-white px-3 py-2 text-sm font-medium text-foreground shadow-sm"><FileTypeIcon name="notes.pdf" size={22} /> notes.pdf</span>
              </div>
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Fling to send</h3>
                <p className="mt-1 opacity-80">Attached a few? Flick one up and only that one goes.</p>
              </div>
            </article>
            <article data-bento className="flex flex-col justify-between gap-5 rounded-[28px] bg-white p-6 md:col-span-3 md:flex-row md:items-center">
              <div>
                <h3 className="text-xl font-semibold tracking-tight">Feels like an app, stays a website</h3>
                <p className="mt-1 max-w-md text-muted-foreground">Add it to your home screen and share straight from any app’s Share menu.</p>
              </div>
              <ul className="flex flex-wrap gap-2" aria-label="Also included">
                {["Install as an app", "Share menu", "Dark mode", "हिन्दी", "Whole folders", "Photo galleries", "Link previews", "Save all as ZIP"].map((t) => (
                  <li key={t} lang={t === "हिन्दी" ? "hi" : undefined} className="flex items-center gap-1.5 rounded-full border border-[#111]/15 px-3.5 py-1.5 text-sm font-medium">
                    <CheckIcon className="size-3.5" /> {t}
                  </li>
                ))}
              </ul>
            </article>
          </div>
        </Section>

        {/* Avatar parade */}
        <section data-parade-wrap aria-label="ShareHat avatars" className="overflow-hidden py-10">
          <div data-reveal className="mb-8 px-5 text-center">
            <h2 className="text-[32px] leading-[1.05] font-semibold tracking-tight md:text-5xl">Meet the squad.</h2>
            <p className="mt-3 text-muted-foreground">Every device gets a random fruit-and-animal name. Who will you be?</p>
          </div>
          <ul data-parade className="flex w-max gap-4 pl-[8vw]">
            {[...CAST, ...CAST.slice(0, 6)].map((c, i) => (
              <li key={i} aria-hidden={i >= CAST.length || undefined} className="flex shrink-0 flex-col items-center gap-2 rounded-[28px] bg-white px-5 pt-5 pb-4 shadow-xs">
                <Avatar profile={c} size={88} />
                <span className="text-sm font-semibold whitespace-nowrap">{c.name}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Comparison */}
        <Section eyebrow="Compare" title="Why not just AirDrop it?" sub="Because half your devices aren’t Apple, and emailing yourself is a cry for help.">
          <div data-reveal className="overflow-x-auto rounded-[28px] bg-white p-2 md:p-4">
            <table className="w-full min-w-[640px] border-separate border-spacing-0 text-left text-sm">
              <caption className="sr-only">ShareHat compared with AirDrop, Quick Share and emailing files to yourself</caption>
              <thead>
                <tr>
                  <th scope="col" className="p-3 font-medium text-muted-foreground">
                    Feature
                  </th>
                  {COMPARE.columns.map((c, i) => (
                    <th key={c} scope="col" className={cn("p-3 text-center font-semibold", i === 0 && "rounded-t-2xl bg-[#111] text-white")}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARE.rows.map((r, ri) => (
                  <tr key={r.label}>
                    <th scope="row" className="border-t p-3 font-medium">
                      {r.label}
                    </th>
                    {r.values.map((v, i) => (
                      <td key={i} className={cn("border-t p-3 text-center", i === 0 && "bg-[#111] text-white", i === 0 && ri === COMPARE.rows.length - 1 && "rounded-b-2xl")}>
                        {v ? <CheckIcon className={cn("mx-auto size-5", i === 0 ? "text-[#7CE0A3]" : "text-mint-strong")} aria-label="Yes" /> : <XIcon className="mx-auto size-5 text-muted-foreground/60" aria-label="No" />}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        {/* FAQ */}
        <Section id="faq" eyebrow="FAQ" title="Questions, answered fast.">
          <div className="mx-auto grid max-w-5xl gap-3 md:grid-cols-2">
            {FAQ.map((f) => (
              <details key={f.q} data-reveal className="group rounded-3xl bg-white p-5 shadow-xs open:bg-white">
                <summary className="flex cursor-pointer list-none items-start justify-between gap-4 text-[17px] font-semibold tracking-tight">
                  <h3>{f.q}</h3>
                  <span aria-hidden className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-lg transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-[15px] text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-16 md:px-8">
          <div data-cta-card className="relative overflow-hidden rounded-[36px] bg-[#111] px-6 py-14 text-center text-white md:py-20">
            <Blob shape="sunny" className="-top-16 -left-16 size-64 text-lavender/30" />
            <Blob shape="clover" className="-right-12 -bottom-16 size-72 text-mint/25" />
            <div className="relative">
              <div className="mb-6 flex justify-center -space-x-3">
                {CAST.slice(5, 10).map((c) => (
                  <Avatar key={c.name} profile={c} size={56} className="ring-2 ring-[#111]" />
                ))}
              </div>
              <h2 className="mx-auto max-w-2xl text-4xl leading-[1.02] font-semibold tracking-tight text-balance md:text-6xl">Your phone and laptop, finally on speaking terms.</h2>
              <p className="mx-auto mt-4 max-w-md text-white/70">Open it on both devices and send something. Takes about ten seconds.</p>
              <Button asChild size="lg" variant="white" className="mt-8 h-13 px-8 text-base">
                <Link to="/" onClick={() => track("landing-cta")}>
                  Start sharing, it’s free <ArrowRightIcon />
                </Link>
              </Button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-black/5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground md:px-8">
          <span>ShareHat · Encrypted in transit · Nothing stored</span>
          <nav aria-label="Footer" className="flex flex-wrap gap-5">
            <Link to="/" className="hover:text-foreground">Open app</Link>
            <Link to="/how-it-works" className="hover:text-foreground">Guide</Link>
            <Link to="/extension" className="hover:text-foreground">Chrome extension</Link>
            <Link to="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link to="/terms" className="hover:text-foreground">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
