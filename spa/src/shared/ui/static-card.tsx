import * as React from "react"
import { cn } from "@/shared/lib/utils"

function StaticCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="static-card"
      className={cn(
        "flex flex-col gap-6 rounded-xl border bg-transparent py-6 text-foreground",
        className
      )}
      {...props}
    />
  )
}

export { StaticCard }
