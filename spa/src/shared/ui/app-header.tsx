import * as React from "react"
import { cn } from "@/shared/lib/utils"

export interface AppHeaderProps {
  readonly logo: React.ReactNode
  readonly navigation?: React.ReactNode
  readonly actions?: React.ReactNode
  readonly mobileMenu?: React.ReactNode
  readonly className?: string
}

export function AppHeader({
  logo,
  navigation,
  actions,
  mobileMenu,
  className,
}: AppHeaderProps) {
  return (
    <header
      className={cn(
        "sticky top-0 z-20 flex h-16 w-full items-center justify-between gap-4 border-b border-border bg-background px-4 py-2 md:h-21 md:px-6",
        className
      )}
    >
      <div className="flex items-center gap-6">
        {logo}
        {navigation ? <div className="hidden md:flex">{navigation}</div> : null}
      </div>
      <div className="flex items-center gap-2">
        {actions}
        {mobileMenu}
      </div>
    </header>
  )
}
