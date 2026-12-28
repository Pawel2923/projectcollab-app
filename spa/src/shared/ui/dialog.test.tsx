import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { AlertDialog, AlertDialogContent } from "./alert-dialog"
import { Dialog, DialogContent } from "./dialog"

vi.mock("@base-ui/react/dialog", () => ({
  Dialog: {
    Root: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Trigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Portal: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Backdrop: (props: React.ComponentProps<"div">) => <div {...props} />,
    Popup: (props: React.ComponentProps<"div">) => <div {...props} />,
    Close: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Title: (props: React.ComponentProps<"h2">) => <h2 {...props} />,
    Description: (props: React.ComponentProps<"p">) => <p {...props} />,
  },
}))

vi.mock("@base-ui/react/alert-dialog", () => ({
  AlertDialog: {
    Root: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Trigger: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Portal: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Backdrop: (props: React.ComponentProps<"div">) => <div {...props} />,
    Popup: (props: React.ComponentProps<"div">) => <div {...props} />,
    Close: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Title: (props: React.ComponentProps<"h2">) => <h2 {...props} />,
    Description: (props: React.ComponentProps<"p">) => <p {...props} />,
  },
}))

describe("Dialog & AlertDialog overflow behavior", () => {
  it("constrains DialogContent height to the viewport and enables vertical scrolling", () => {
    const html = renderToString(
      <Dialog open>
        <DialogContent>Tall content</DialogContent>
      </Dialog>
    )

    expect(html).toContain("max-h-[calc(100dvh-2rem)]")
    expect(html).toContain("overflow-y-auto")
  })

  it("constrains AlertDialogContent height to the viewport and enables vertical scrolling", () => {
    const html = renderToString(
      <AlertDialog open>
        <AlertDialogContent>Tall alert content</AlertDialogContent>
      </AlertDialog>
    )

    expect(html).toContain("max-h-[calc(100dvh-2rem)]")
    expect(html).toContain("overflow-y-auto")
  })
})
