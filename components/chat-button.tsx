import * as React from "react"

import { cn } from "@/lib/utils"

function ChatButton({
  className,
  type = "button",
  ...props
}: React.ComponentProps<"button">) {
  return (
    <button
      type={type}
      className={cn(
        "shrink-0 rounded-full px-6 font-medium shadow-neu-sm outline-none focus-visible:ring-2 focus-visible:ring-neu-foreground/60 active:shadow-neu-inset disabled:opacity-60",
        className
      )}
      {...props}
    />
  )
}

export { ChatButton }
