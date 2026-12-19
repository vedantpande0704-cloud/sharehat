import { lazy, Suspense } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter, HashRouter, Route, Routes } from "react-router-dom"
import { IS_STATIC } from "@/lib/config"
import { Toaster } from "@/components/ui/sonner"
import AppPage from "@/pages/AppPage"
import { MotionConfig } from "motion/react"
import { registerServiceWorker } from "@/lib/shareInbox"
import { ErrorBoundary } from "@/components/sharehat/ErrorBoundary"
import "./index.css"

// Static HTML build uses #/routes so pages work from a file or any simple server.
const Router = IS_STATIC ? HashRouter : BrowserRouter

// Info pages arrive prerendered: load the open page's code before the first render so it never flashes blank.
const loaders = {
  about: () => import("@/pages/About"),
  how: () => import("@/pages/HowItWorks"),
  legal: () => import("@/pages/Legal"),
  ext: () => import("@/pages/ExtensionPage"),
  notFound: () => import("@/pages/NotFound"),
}
type Key = keyof typeof loaders
const pages = Object.fromEntries(Object.entries(loaders).map(([k, l]) => [k, lazy(l)])) as unknown as Record<Key, React.ComponentType<any>>
const route = location.pathname.replace(/\/+$/, "") || "/"
const KNOWN: Record<string, Key> = { "/about": "about", "/how-it-works": "how", "/privacy": "legal", "/terms": "legal", "/extension": "ext" }
const current: Key | undefined = IS_STATIC ? undefined : KNOWN[route] ?? (route === "/" || route === "/app" ? undefined : "notFound")
const About = (p: object) => <pages.about {...p} />
const HowItWorks = (p: object) => <pages.how {...p} />
const Legal = (p: { doc: "privacy" | "terms" }) => <pages.legal {...p} />
const ExtensionPage = (p: object) => <pages.ext {...p} />
const NotFound = (p: object) => <pages.notFound {...p} />

function boot() {
createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
  <MotionConfig reducedMotion="user">
  <Router>
    <Suspense fallback={<div className="min-h-dvh bg-page" />}>
      <Routes>
        <Route path="/" element={<AppPage />} />
        <Route path="/app" element={<AppPage />} />
        <Route path="/about" element={<About />} />
        <Route path="/how-it-works" element={<HowItWorks />} />
        <Route path="/privacy" element={<Legal doc="privacy" />} />
        <Route path="/terms" element={<Legal doc="terms" />} />
        <Route path="/extension" element={<ExtensionPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Suspense>
    <Toaster position="bottom-center" />
  </Router>
  </MotionConfig>
  </ErrorBoundary>
)
}

if (!IS_STATIC) registerServiceWorker()
if (current) loaders[current]().then((m) => ((pages[current] = m.default), boot()), boot)
else boot()
