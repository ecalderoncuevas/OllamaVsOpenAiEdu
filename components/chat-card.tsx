import * as React from "react"

import { cn } from "@/lib/utils"

function ChatCard({ className, ...props }: React.ComponentProps<"section">) {
  return (
    <section
      className={cn(
        "flex h-full w-full max-w-7xl flex-col rounded-4xl bg-neu p-6 text-neu-foreground shadow-neu",
        className
      )}
      {...props}
    />
  )
}

export { ChatCard }
