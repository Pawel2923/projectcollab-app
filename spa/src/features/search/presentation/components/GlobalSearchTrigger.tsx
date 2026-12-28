import * as React from "react"
import { Search } from "lucide-react"
import { m } from "@/paraglide/messages"
import { Button } from "@/shared/ui"
import { SearchCommandDialog } from "./SearchCommandDialog"

export function GlobalSearchTrigger() {
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "k" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault()
        setOpen((prev) => !prev)
      }
    }

    document.addEventListener("keydown", handleKeyDown)
    return () => {
      document.removeEventListener("keydown", handleKeyDown)
    }
  }, [])

  return (
    <>
      <Button
        type="button"
        variant="outline"
        onClick={() => setOpen(true)}
        aria-label={m.search_trigger_aria_label()}
        className="hidden h-9 w-56 justify-between rounded-full bg-background px-3.5 text-sm font-normal text-muted-foreground hover:text-foreground sm:inline-flex lg:w-64"
      >
        <span className="flex items-center gap-2 truncate">
          <Search className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate">{m.search_trigger_placeholder()}</span>
        </span>
        <kbd className="pointer-events-none hidden rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[10px] font-medium text-muted-foreground md:inline-block">
          {m.search_shortcut_hint()}
        </kbd>
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        aria-label={m.search_trigger_aria_label()}
        className="sm:hidden"
      >
        <Search className="size-4" aria-hidden="true" />
      </Button>

      <SearchCommandDialog open={open} onOpenChange={setOpen} />
    </>
  )
}
