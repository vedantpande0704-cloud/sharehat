import legal from "@/content/legal.json"
import { SiteLayout } from "@/components/sharehat/SiteLayout"

type Section = { title: string; blocks: { t: "p" | "li"; x: string }[] }

const meta = {
  privacy: { updated: "Last updated 6 December 2026", title: "Privacy Policy", intro: "What ShareHat processes to connect your devices, and what it never sees." },
  terms: { updated: "Last updated 15 August 2026 · Effective 15 September 2026", title: "Terms of Service", intro: "The rules for using ShareHat." },
}

export default function Legal({ doc }: { doc: "privacy" | "terms" }) {
  const sections = (legal as Record<string, Section[]>)[doc]
  const m = meta[doc]
  return (
    <SiteLayout title={m.title}>
      <div className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8">
        <article className="mx-auto max-w-[760px] rounded-[28px] bg-white px-6 py-10 md:px-14 md:py-14">
          <p className="text-sm text-muted-foreground">{m.updated}</p>
          <h1 className="mt-2 text-[34px] font-semibold tracking-tight md:text-[40px]">{m.title}</h1>
          <p className="mt-3 text-lg text-muted-foreground">{m.intro}</p>
          <nav aria-label="Sections" className="mt-8 rounded-2xl bg-muted p-5">
            <ol className="grid gap-1.5 text-sm sm:grid-cols-2">
              {sections.map((s, i) => (
                <li key={s.title}>
                  <a href={`#s${i}`} className="text-muted-foreground hover:text-foreground">
                    {s.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
          {sections.map((s, i) => (
            <section key={s.title} id={`s${i}`} className="mt-10 scroll-mt-6">
              <h2 className="text-xl font-semibold">{s.title}</h2>
              <div className="mt-3 space-y-3 leading-relaxed text-[#3f4248]">{renderBlocks(s.blocks)}</div>
            </section>
          ))}
        </article>
      </div>
    </SiteLayout>
  )
}

function renderBlocks(blocks: Section["blocks"]) {
  const out: React.ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) out.push(<ul key={out.length} className="list-disc space-y-1.5 pl-5">{list.map((x) => <li key={x}>{x}</li>)}</ul>)
    list = []
  }
  for (const b of blocks) {
    if (b.t === "li") list.push(b.x)
    else {
      flush()
      out.push(<p key={out.length}>{b.x}</p>)
    }
  }
  flush()
  return out
}
