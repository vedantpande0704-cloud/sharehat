import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { SiteLayout } from "@/components/sharehat/SiteLayout"

export default function NotFound() {
  return (
    <SiteLayout title="Page not found">
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 px-5 py-28 text-center">
        <h1 className="text-3xl font-semibold">This page doesn’t exist</h1>
        <p className="text-muted-foreground">If someone sent you a code, you can enter it in the app.</p>
        <Button asChild className="mt-3">
          <Link to="/app">Open ShareHat</Link>
        </Button>
      </div>
    </SiteLayout>
  )
}
