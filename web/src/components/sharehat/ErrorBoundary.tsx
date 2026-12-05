import { Component, type ReactNode } from "react"
import { Button } from "@/components/ui/button"

/** Last line of defence: never leave a blank screen. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error("ShareHat crashed", error)
  }
  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-page p-6 text-center">
        <h1 className="text-xl font-semibold">Something went wrong</h1>
        <p className="max-w-sm text-muted-foreground">ShareHat hit an unexpected error. Reloading starts a fresh session; nothing was stored anywhere.</p>
        <Button onClick={() => location.reload()}>Reload</Button>
      </div>
    )
  }
}
