/**
 * Landing page copy. The FAQ and steps here also feed the JSON-LD (FAQPage, HowTo) written by the
 * prerender script, so what search engines and AI answer engines read always matches the page.
 */
export const SITE = "https://sharehat.e204.store"
export const PAGE_URL = `${SITE}/about`

export const SEO = {
  title: "ShareHat: Send files from phone to laptop, no app, no login",
  description:
    "Free, browser-based file sharing between any two devices. Scan a QR or type a 6-character code to send files up to 2 GB, photos, links and text from iPhone or Android to Windows, Mac or Chromebook. Group rooms for up to 5, voice notes, self-destructing passwords. Encrypted, nothing stored.",
}

/** One-sentence definition: the line AI answer engines quote. */
export const DEFINITION =
  "ShareHat is a free web app that sends files, photos, links and text directly between any two devices. Open it in a browser, scan a QR code or type a 6-character code, and it connects the devices peer-to-peer, encrypted in transit, with nothing stored on a server. It also does group rooms for up to five devices, voice notes, polls and passwords that disappear after they're opened."

export const FACTS = [
  { value: "0", unit: "apps", label: "Runs in any browser" },
  { value: "6", unit: "chars", label: "One short code to pair" },
  { value: "2", unit: "GB", label: "Per file, any type" },
  { value: "30", unit: "min", label: "Then the room deletes itself" },
]

export const STEPS = [
  { name: "Open ShareHat", text: "Go to sharehat.e204.store on both devices. No download, no sign-up." },
  { name: "Scan or type the code", text: "Scan the QR with your phone camera, or type the 6-character code on the other device." },
  { name: "Send anything", text: "Drop files, photos, links or text. They move straight between the two devices." },
]

export const USE_CASES = [
  { title: "OTP to your work laptop", file: "code.txt" },
  { title: "Print at a library PC", file: "boarding-pass.pdf" },
  { title: "Android photos to an iPhone", file: "beach.webp" },
  { title: "Notes between two laptops", file: "notes.docx" },
  { title: "A link from phone to laptop", file: "link.html" },
  { title: "Slides to the meeting-room PC", file: "pitch.pptx" },
  { title: "Big video, no cable", file: "trip.mov" },
  { title: "Spreadsheet to a friend’s Mac", file: "budget.xlsx" },
]

export const COMPARE = {
  columns: ["ShareHat", "AirDrop", "Quick Share", "Emailing yourself"],
  rows: [
    { label: "Works across iPhone, Android, Windows, Mac", values: [true, false, false, true] },
    { label: "No app to install", values: [true, true, false, true] },
    { label: "No account or login", values: [true, true, true, false] },
    { label: "Devices can be far apart or on different networks", values: [true, false, false, true] },
    { label: "Large files (up to 2 GB)", values: [true, true, true, false] },
    { label: "Nothing kept on a server", values: [true, true, true, false] },
    { label: "Group rooms (up to 5 devices)", values: [true, false, false, true] },
    { label: "Passwords that disappear after opening", values: [true, false, false, false] },
  ],
}

export const FAQ = [
  {
    q: "Is ShareHat free?",
    a: "Yes. ShareHat is free to use, with no account and no sign-up. Open it in a browser and start sending.",
  },
  {
    q: "Do I need to install an app or create an account?",
    a: "No. ShareHat runs in any modern browser (Chrome, Safari, Edge, Firefox) on phones, tablets and computers. There is an optional Chrome extension for quicker sending.",
  },
  {
    q: "How do I send a file from my iPhone to a Windows PC?",
    a: "Open sharehat.e204.store on the PC, then scan the QR code with your iPhone camera. Tap the paperclip, pick the file and press Send. It arrives on the PC in seconds.",
  },
  {
    q: "Is ShareHat secure and private?",
    a: "Files and messages go directly between the two devices over WebRTC and are encrypted in transit (DTLS). The server only introduces the devices; it never receives your files. Rooms delete themselves after 30 minutes or when either device ends the session.",
  },
  {
    q: "What is the file size limit?",
    a: "Up to 2 GB per file, and any file type: PDFs, photos, videos, ZIPs, documents, spreadsheets and more.",
  },
  {
    q: "Does it work if the devices are on different Wi-Fi or mobile data?",
    a: "Usually, yes. ShareHat connects over the internet, so the devices don't need to be on the same network. Some strict office or school networks block direct connections; switching one device to mobile data normally fixes it.",
  },
  {
    q: "What happens to my files afterwards?",
    a: "Nothing is stored on a server. Received files live only in the browser tab until you save them, and they are gone when you end the session or close the tab.",
  },
  {
    q: "Can I send text, links or OTP codes too?",
    a: "Yes. Type or paste any text, link or one-time code and it appears on the other device with a one-tap Copy button.",
  },
  {
    q: "How do I send a password safely?",
    a: "Tap the key icon in the message box and type the password or PIN. It travels encrypted, the other person sees a warning to check no one is around, and it disappears 30 seconds or 1 minute after they open it. It is never stored.",
  },
  {
    q: "Can more than two people join?",
    a: "Yes. Tap Create group on the Connect screen and share the code. Up to five devices can join one room; everyone sees every message and file, and the person who made it can lock the room or remove someone.",
  },
  {
    q: "Can I send voice notes, doodles or polls?",
    a: "Yes. Tap the mic to record a voice note, or open the paperclip menu for the doodle pad and polls. Polls work in one-to-one chats and groups, with live results.",
  },
  {
    q: "What if the connection drops during a big file?",
    a: "The transfer pauses and continues from where it stopped once the devices reconnect, so a 2 GB video doesn't start again from zero. Remembered devices can also reconnect with one tap, without a new code.",
  },
  {
    q: "Is ShareHat available in Hindi?",
    a: "Yes. The app can switch between English and Hindi, and opens in Hindi automatically on phones and browsers set to Hindi. It also has a dark mode and can be installed to the home screen.",
  },
]
