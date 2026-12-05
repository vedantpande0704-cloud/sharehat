/** Server-side render of the landing page, so /about ships real HTML for search and answer engines. */
import { renderToString } from "react-dom/server"
import { StaticRouter } from "react-router-dom"
import About from "@/pages/About"
import { DEFINITION, FAQ, PAGE_URL, SEO, SITE, STEPS } from "@/pages/about/content"

export function render() {
  return renderToString(
    <StaticRouter location="/about">
      <About />
    </StaticRouter>
  )
}

export const seo = { ...SEO, url: PAGE_URL, site: SITE }

export function jsonLd() {
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "ShareHat",
      url: SITE,
      description: DEFINITION,
      applicationCategory: "UtilitiesApplication",
      operatingSystem: "Any (web browser): iOS, Android, Windows, macOS, ChromeOS, Linux",
      browserRequirements: "Requires a modern browser with WebRTC",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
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
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "ShareHat",
      url: SITE,
    },
  ]
}
