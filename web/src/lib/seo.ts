/** Titles and descriptions for the info pages. Used by the prerender (head tags) and by SiteLayout (tab title). */
export const SITE = "https://sharehat.in"

export const HOME_TITLE = "ShareHat: Share files between any devices, no app, no login"

export type PageSeo = { title: string; description: string; path: string; noindex?: boolean }

export const PAGE_SEO: Record<string, PageSeo> = {
  "/how-it-works": {
    path: "/how-it-works",
    title: "How ShareHat works: share files between devices with a code",
    description:
      "Open ShareHat on two devices, scan the QR or type the 6-character code, and send files up to 2 GB. Encrypted in transit. No app, no account.",
  },
  "/extension": {
    path: "/extension",
    title: "ShareHat Chrome extension: send links and text to your phone",
    description:
      "Add the free ShareHat extension to Chrome, Edge or Brave, pair it with your phone, then right-click any text, link or page to send it. No account needed.",
  },
  "/privacy": {
    path: "/privacy",
    title: "Privacy Policy · ShareHat",
    description:
      "What ShareHat processes to connect your devices: files are sent encrypted, our servers don't keep their contents, and rooms close after about 30 minutes.",
  },
  "/terms": {
    path: "/terms",
    title: "Terms of Service · ShareHat",
    description: "The rules for using ShareHat, the free browser app for sharing files between devices without an app or account.",
  },
  "/404": {
    path: "/404",
    title: "Page not found · ShareHat",
    description: "This page doesn’t exist. Open ShareHat to share files between your devices.",
    noindex: true,
  },
}

/** Paths the server answers with 200; everything else (outside static files and the API) is a 404. */
export const APP_PATHS = ["/", "/app", "/about", ...Object.keys(PAGE_SEO).filter((p) => p !== "/404")]
