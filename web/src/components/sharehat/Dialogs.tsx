import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import type { FileItem } from "@/session/engine"

/** Replaces the browser confirm(). Warns about received files that aren't saved yet. */
export function EndSessionDialog({ open, onOpenChange, onConfirm, unsaved, connected, mode = "pair" }: { open: boolean; onOpenChange: (o: boolean) => void; onConfirm: () => void; unsaved: FileItem[]; connected: boolean; mode?: "pair" | "group-host" | "group-member" }) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{mode === "group-member" ? "Leave this group?" : mode === "group-host" ? "End the group for everyone?" : connected ? "End this session for both devices?" : "End this session?"}</AlertDialogTitle>
          <AlertDialogDescription>{mode === "group-member" ? "Your chat is cleared on this device. The others can keep going." : "The room is deleted and the chat is cleared. This can’t be undone."}</AlertDialogDescription>
        </AlertDialogHeader>
        {unsaved.length > 0 && (
          <p className="rounded-xl bg-peach px-3 py-2.5 text-sm text-peach-foreground">
            {unsaved.length === 1 ? "1 received file isn’t saved yet: " : `${unsaved.length} received files aren’t saved yet: `}
            <strong className="font-medium">{unsaved.map((f) => f.name).join(", ")}</strong>
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Keep session</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm} className="bg-destructive hover:bg-destructive/90">
            {mode === "group-member" ? "Leave group" : mode === "group-host" ? "End for everyone" : connected ? "End for both" : "End session"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const steps = [
  ["Open ShareHat", "On the device that has the thing. You get a private room with a code and a QR."],
  ["Scan or type the code", "Point the other device’s camera at the QR, type the six characters, or open the shared link."],
  ["Send, then end it", "Text and files stream device to device. End the session and the room is gone on both."],
]

export function HowItWorksDialog({ open, onOpenChange, guideHref = "/how-it-works" }: { open: boolean; onOpenChange: (o: boolean) => void; guideHref?: string }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>How ShareHat works</DialogTitle>
          <DialogDescription>Two devices, one private room, nothing stored.</DialogDescription>
        </DialogHeader>
        <ol className="flex flex-col gap-2.5">
          {steps.map(([t, d], i) => (
            <li key={t} className="flex gap-3 rounded-2xl bg-muted p-3.5">
              <span className="tabular flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">{i + 1}</span>
              <span className="text-sm">
                <strong className="block font-semibold">{t}</strong>
                <span className="text-muted-foreground">{d}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button asChild variant="link" className="px-0">
            <a href={guideHref} target={guideHref.startsWith("http") ? "_blank" : undefined} rel="noreferrer">
              Full guide and FAQ
            </a>
          </Button>
          <Button onClick={() => onOpenChange(false)}>Got it</Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
