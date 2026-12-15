import * as React from "react"
import { createLink } from "@tanstack/react-router"
import { cn } from "@/shared/lib/utils"
import { Card, CardAction, CardContent, CardHeader } from "./card"

function InteractiveCard({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <Card
      className={cn("relative transition-colors hover:bg-hover", className)}
      {...props}
    />
  )
}

const BaseInteractiveCardLink = React.forwardRef<
  HTMLAnchorElement,
  React.ComponentPropsWithoutRef<"a">
>(({ className, ...props }, ref) => (
  <a
    ref={ref}
    className={cn("absolute inset-0 z-10 rounded-xl", className)}
    {...props}
  />
))
BaseInteractiveCardLink.displayName = "InteractiveCardLink"

const InteractiveCardLink = createLink(BaseInteractiveCardLink)

function InteractiveCardHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <CardHeader
      className={cn("pointer-events-none relative", className)}
      {...props}
    />
  )
}

function InteractiveCardAction({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <CardAction
      className={cn("pointer-events-auto relative z-20", className)}
      {...props}
    />
  )
}

function InteractiveCardContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <CardContent
      className={cn("pointer-events-none relative z-0", className)}
      {...props}
    />
  )
}

export {
  InteractiveCard,
  InteractiveCardAction,
  InteractiveCardContent,
  InteractiveCardHeader,
  InteractiveCardLink,
}
