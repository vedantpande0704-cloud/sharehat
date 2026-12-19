import { useEffect } from "react"
import { Link, useLocation } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Logo } from "./Logo"
import { PAGE_SEO } from "@/lib/seo"

/** Header + footer for the marketing and info pages. */
export function SiteLayout({ children, title }: { children: React.ReactNode; title?: string }) {
  const { search, pathname } = useLocation()
  useEffect(() => {
    // Keep the tab title the same as the prerendered <title>, so Google sees one title per page.
    const seo = PAGE_SEO[pathname.replace(/\/+$/, "") || "/"]
    document.title = seo?.title ?? (title ? `${title} · ShareHat` : "ShareHat — move anything between your devices")
  }, [title, pathname])
  // Sections are addressed with ?s=id (not #id) so links also work in the static build's hash router.
  useEffect(() => {
    const id = new URLSearchParams(search).get("s")
    const el = id ? document.getElementById(id) : null
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "smooth" }))
    else window.scrollTo(0, 0)
  }, [search, pathname])
  return (
    <div className="min-h-dvh bg-[#eef0f1]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground">
        Skip to content
      </a>
      <header className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-5 py-5 md:px-8">
        <Link to="/" aria-label="ShareHat home">
          <Logo />
        </Link>
        <nav aria-label="Main" className="flex items-center gap-1 text-sm md:gap-6">
          <Link to="/how-it-works" className="hidden text-muted-foreground hover:text-foreground md:inline">
            How it works
          </Link>
          <Link to="/privacy" className="hidden text-muted-foreground hover:text-foreground md:inline">
            Privacy
          </Link>
          <Link to="/extension" className="hidden text-muted-foreground hover:text-foreground md:inline">
            Extension
          </Link>
          <Button asChild>
            <Link to="/">Start sharing</Link>
          </Button>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="border-t border-black/5">
        <div className="mx-auto flex max-w-[1200px] flex-wrap justify-between gap-4 px-5 py-7 text-sm text-muted-foreground md:px-8">
          <span>ShareHat · Encrypted in transit · Nothing stored</span>
          <nav aria-label="Footer" className="flex gap-6">
            <Link to="/how-it-works" className="hover:text-foreground">
              Guide
            </Link>
            <Link to="/privacy" className="hover:text-foreground">
              Privacy
            </Link>
            <Link to="/terms" className="hover:text-foreground">
              Terms
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}
