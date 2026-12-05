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

const loadAbout = () => import("@/pages/About")
// /about arrives prerendered: load it before the first render so the page never flashes blank.
let About: React.ComponentType = lazy(loadAbout)
const onAbout = !IS_STATIC && /^\/about\/?$/.test(location.pathname)
const HowItWorks = lazy(() => import("@/pages/HowItWorks"))
const Legal = lazy(() => import("@/pages/Legal"))
const ExtensionPage = lazy(() => import("@/pages/ExtensionPage"))
const NotFound = lazy(() => import("@/pages/NotFound"))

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
if (onAbout) loadAbout().then((m) => ((About = m.default), boot()), boot)
else boot()
