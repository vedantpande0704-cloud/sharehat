import { Link } from "react-router-dom"
import { DownloadIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { SiteLayout } from "@/components/sharehat/SiteLayout"
import { asset } from "@/lib/config"

const steps: [string, React.ReactNode][] = [
  ["Download and unzip", <>Download the ZIP below and extract it to a folder you’ll keep, for example <code className="rounded bg-muted px-1.5 py-0.5 text-sm">Documents/sharehat-extension</code>.</>],
  ["Open your extensions page", <>Paste <code className="rounded bg-muted px-1.5 py-0.5 text-sm">chrome://extensions</code> into the address bar (Edge: <code className="rounded bg-muted px-1.5 py-0.5 text-sm">edge://extensions</code>, Brave: <code className="rounded bg-muted px-1.5 py-0.5 text-sm">brave://extensions</code>).</>],
  ["Turn on Developer mode", "Use the toggle in the top-right corner (in Edge it’s in the left sidebar)."],
  ["Load the folder", <>Click <strong className="font-semibold">Load unpacked</strong> and pick the folder that contains <code className="rounded bg-muted px-1.5 py-0.5 text-sm">manifest.json</code>. Pin ShareHat to your toolbar.</>],
  ["Pair and share", "Click the ShareHat icon and open the side panel. Pair with your phone, then right-click any text, link or page to send it."],
]

export default function ExtensionPage() {
  return (
    <SiteLayout title="Chrome extension">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 pb-20 md:px-8 lg:grid-cols-[1fr_1.2fr]">
        <div className="pt-6">
          <p className="inline-flex h-8 items-center rounded-full bg-white px-3 text-xs font-medium shadow-xs">Manifest V3 · v2.0</p>
          <h1 className="mt-5 text-[40px] leading-tight font-semibold tracking-tight md:text-[52px]">ShareHat for Chrome</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted-foreground">Keep ShareHat open in your browser’s side panel, send the current tab in one click, or right-click any selection or link to send it to your phone.</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg">
              <a href={asset("/downloads/sharehat-extension.zip")} download>
                <DownloadIcon /> Download extension (.zip)
              </a>
            </Button>
            <Button asChild size="lg" variant="white">
              <Link to="/app">Use the web app</Link>
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Works in Chrome, Edge, Brave, Opera, Arc and other Chromium browsers.</p>
        </div>
        <ol className="flex flex-col gap-3 rounded-[28px] bg-white p-6 md:p-8">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-4 rounded-2xl p-3">
              <span className="tabular flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">{i + 1}</span>
              <div>
                <h2 className="font-semibold">{t}</h2>
                <p className="mt-1 leading-relaxed text-muted-foreground">{d}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </SiteLayout>
  )
}
