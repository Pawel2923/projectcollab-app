import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToString } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { m } from "@/paraglide/messages"
import { OrganizationImageSettingsCard } from "./OrganizationImageSettingsCard"

function renderCard(props: {
  organizationId?: number
  organizationName?: string
  imageUrl?: string | null
}) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  return renderToString(
    <QueryClientProvider client={queryClient}>
      <OrganizationImageSettingsCard
        organizationId={props.organizationId ?? 10}
        organizationName={props.organizationName ?? "Acme Engineering"}
        imageUrl={props.imageUrl}
      />
    </QueryClientProvider>
  )
}

describe("OrganizationImageSettingsCard", () => {
  it("renders current organization image above a full-width centered dropzone with muted instructions", () => {
    const html = renderCard({
      imageUrl: "/core-api/organizations/10/image?v=1",
    })

    const imageIndex = html.indexOf(
      'src="/core-api/organizations/10/image?v=1"'
    )
    const dropzoneIndex = html.indexOf(
      'data-testid="organization-image-dropzone"'
    )
    const uploadButtonIndex = html.indexOf(
      m.org_settings_image_replace_button()
    )
    const descriptionIndex = html.indexOf(
      m.org_settings_image_dropzone_description()
    )

    expect(imageIndex).toBeGreaterThan(-1)
    expect(dropzoneIndex).toBeGreaterThan(imageIndex)
    expect(uploadButtonIndex).toBeGreaterThan(dropzoneIndex)
    expect(descriptionIndex).toBeGreaterThan(dropzoneIndex)
    expect(html).toContain("w-full")
    expect(html).toContain("border-dashed")
    expect(html).toContain("items-center")
    expect(html).toContain("justify-center")
    expect(html).toContain("text-muted-foreground")
    expect(html).toContain(m.org_settings_image_remove_button())
  })

  it("renders upload button inside the dropzone when organization has no image", () => {
    const html = renderCard({ imageUrl: null })

    const dropzoneIndex = html.indexOf(
      'data-testid="organization-image-dropzone"'
    )
    const uploadButtonIndex = html.indexOf(
      m.org_settings_image_upload_button(),
      dropzoneIndex
    )

    expect(dropzoneIndex).toBeGreaterThan(-1)
    expect(uploadButtonIndex).toBeGreaterThan(dropzoneIndex)
    expect(html).not.toContain(m.org_settings_image_remove_button())
  })
})
