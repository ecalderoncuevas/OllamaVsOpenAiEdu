import * as React from "react"

import { cn } from "@/lib/utils"

function ChatInput({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type="text"
      autoComplete="off"
      placeholder="Escribe un mensaje..."
      aria-label="Mensaje"
      className={cn(
        "h-14 w-full shrink-0 rounded-full bg-neu px-6 text-base text-neu-foreground shadow-neu-inset transition-shadow outline-none placeholder:text-neu-foreground/70 focus-visible:ring-2 focus-visible:ring-neu-foreground/60",
        className
      )}
      {...props}
    />
  )
}

export { ChatInput }
