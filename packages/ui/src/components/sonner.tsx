import { Toaster as Sonner, type ToasterProps } from "sonner"

function Toaster(props: ToasterProps) {
  return (
    <Sonner
      className="toaster group"
      toastOptions={{
        classNames: {
          toast: "!rounded-2xl !border-0 !bg-primary !text-primary-foreground !shadow-lg !font-sans",
          description: "!text-white/75",
          actionButton: "!rounded-full !bg-white !text-primary",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
export { toast } from "sonner"
