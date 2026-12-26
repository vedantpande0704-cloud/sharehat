/** Server-side render of the info pages, so each one ships real HTML and its own head tags for search and answer engines. */
import type { ReactNode } from "react"
import { renderToString } from "react-dom/server"
import { StaticRouter } from "react-router-dom"
import About from "@/pages/About"
import HowItWorks from "@/pages/HowItWorks"
import Legal from "@/pages/Legal"
import ExtensionPage from "@/pages/ExtensionPage"
import NotFound from "@/pages/NotFound"
import { DEFINITION, FAQ, PAGE_URL, SEO, SITE, STEPS } from "@/pages/about/content"
import { PAGE_SEO } from "@/lib/seo"

type Page = {
  file: string
  location: string
  element: ReactNode
  seo: { title: string; description: string; url: string; site: string; noindex?: boolean }
  jsonLd: object[]
}

const breadcrumb = (name: string, url: string) => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "ShareHat", item: `${SITE}/` },
    { "@type": "ListItem", position: 2, name, item: url },
  ],
})

const info = (path: keyof typeof PAGE_SEO, file: string, element: ReactNode, crumb?: string): Page => {
  const s = PAGE_SEO[path]
  const url = `${SITE}${s.path}`
  return {
    file,
    location: s.path,
    element,
    seo: { title: s.title, description: s.description, url, site: SITE, noindex: s.noindex },
    jsonLd: crumb ? [breadcrumb(crumb, url)] : [],
  }
}

function aboutJsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      "@id": `${SITE}/#app`,
      name: "ShareHat",
      url: `${SITE}/`,
      publisher: { "@id": `${SITE}/#org` },
      description: DEFINITION,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser): iOS, Android, Windows, macOS, ChromeOS, Linux",
      browserRequirements: "Requires a modern browser with WebRTC",
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      featureList: [
        "Send files up to 2 GB between any two devices",
        "Pair with a QR code or 6-character code",
        "Peer-to-peer, encrypted in transit (WebRTC DTLS)",
        "No app install and no account",
        "Rooms delete themselves after 30 minutes",
        "Typing indicators, read receipts and automatic reconnect",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "HowTo",
      name: "How to send a file from your phone to your laptop with ShareHat",
      totalTime: "PT1M",
      tool: [{ "@type": "HowToTool", name: "Any web browser" }],
      step: STEPS.map((s, i) => ({ "@type": "HowToStep", position: i + 1, name: s.name, text: s.text, url: `${PAGE_URL}#how` })),
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
    { "@context": "https://schema.org", "@type": "WebSite", "@id": `${SITE}/#site`, name: "ShareHat", url: `${SITE}/`, publisher: { "@id": `${SITE}/#org` } },
  ]
}

const PAGES: Page[] = [
  { file: "about.html", location: "/about", element: <About />, seo: { ...SEO, url: PAGE_URL, site: SITE }, jsonLd: aboutJsonLd() },
  info("/how-it-works", "how-it-works.html", <HowItWorks />, "How it works"),
  info("/extension", "extension.html", <ExtensionPage />, "Chrome extension"),
  info("/privacy", "privacy.html", <Legal doc="privacy" />, "Privacy Policy"),
  info("/terms", "terms.html", <Legal doc="terms" />, "Terms of Service"),
  info("/404", "404.html", <NotFound />),
]

export function pages() {
  return PAGES.map((p) => ({
    file: p.file,
    seo: p.seo,
    jsonLd: p.jsonLd,
    html: renderToString(<StaticRouter location={p.location}>{p.element}</StaticRouter>),
  }))
}
