import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion"
import { SiteLayout } from "@/components/sharehat/SiteLayout"

const steps = [
  ["Open ShareHat on one device", "You get a private room with a 6-character code, a QR code and an invite link.", "bg-lavender text-lavender-foreground"],
  ["Connect the other device", "Scan the QR with its camera, type the code, or open the link.", "bg-sky text-sky-foreground"],
  ["Send anything", "Text, links, images, documents, videos — up to 2 GB per file in the browser.", "bg-mint text-mint-foreground"],
  ["End it", "End the session, or let it close after 30 minutes. The room is deleted on both devices.", "bg-peach text-peach-foreground"],
]

const faqs = [
  ["Do I need to install anything?", "No. ShareHat works in your web browser. The Chrome extension and Windows app are optional shortcuts."],
  ["Do I need an account?", "No. There’s nothing to sign up for or log in to."],
  ["What does the server see?", "Only what it needs to introduce the devices: the room code and connection setup messages. Messages and files go directly between the devices over an encrypted WebRTC channel."],
  ["What is “via relay”?", "Some networks block direct connections. When that happens, ShareHat can use a TURN relay that forwards the encrypted data without being able to read it. The app shows “via relay” so you always know."],
  ["Why did it say the other device disconnected?", "The other device closed the page or lost its connection. The room stays open until it expires, so they can rejoin with the same code."],
  ["How long does a session last?", "30 minutes from when the room is created, or until either device ends it. The app shows a timer and warns you 5 minutes before."],
  ["Are my files saved anywhere?", "Received files live only in that browser tab’s memory. Save the ones you need before ending the session — ShareHat warns you if you haven’t."],
]

export default function HowItWorks() {
  return (
    <SiteLayout title="How it works">
      <div className="mx-auto max-w-[1200px] px-5 pb-20 md:px-8">
        <div className="max-w-[720px] pt-6">
          <h1 className="text-[40px] leading-tight font-semibold tracking-tight md:text-[56px]">How ShareHat works</h1>
          <p className="mt-4 text-lg text-muted-foreground">Move text and files between your own devices without an account, an install, or a copy left on a server.</p>
        </div>
        <ol className="mt-12 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {steps.map(([t, d, c], i) => (
            <li key={t} className={`rounded-3xl p-6 ${c}`}>
              <span className="tabular text-sm font-semibold opacity-80">0{i + 1}</span>
              <h2 className="mt-8 text-lg font-semibold">{t}</h2>
              <p className="mt-2 leading-relaxed opacity-90">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-20 grid gap-12 lg:grid-cols-[1fr_2fr]">
          <h2 className="text-[32px] font-semibold tracking-tight">Questions</h2>
          <Accordion type="multiple" className="rounded-3xl bg-white px-6">
            {faqs.map(([q, a]) => (
              <AccordionItem key={q} value={q}>
                <AccordionTrigger>{q}</AccordionTrigger>
                <AccordionContent className="text-[15px]">{a}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
        <div className="mt-20 flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-white p-8 md:p-12">
          <h2 className="text-2xl font-semibold">Ready when you are.</h2>
          <Button asChild size="lg">
            <Link to="/app">Start a session</Link>
          </Button>
        </div>
      </div>
    </SiteLayout>
  )
}
