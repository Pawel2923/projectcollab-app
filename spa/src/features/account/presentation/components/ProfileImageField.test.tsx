import { renderToString } from "react-dom/server"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { setAppLocale } from "@/shared/i18n"
import { ProfileImageField } from "./ProfileImageField"

function renderField(props: {
  imageUrl?: string | null
  errorMessage?: string | null
}) {
  return renderToString(
    <ProfileImageField
      initials="A"
      displayName="Alice"
      imageUrl={props.imageUrl}
      errorMessage={props.errorMessage}
      onStageUpload={vi.fn()}
      onStageRemove={vi.fn()}
    />
  )
}

describe("ProfileImageField", () => {
  beforeEach(async () => {
    await setAppLocale("en")
  })

  it("renders profile image preview above a full-width centered dropzone with muted instructions", () => {
    const html = renderField({
      imageUrl: "/core-api/users/10/image?v=1",
    })

    const imageIndex = html.indexOf('src="/core-api/users/10/image?v=1"')
    const dropzoneIndex = html.indexOf('data-testid="profile-image-dropzone"')
    const changeButtonIndex = html.indexOf(
      m.account_profile_image_replace_button()
    )
    const descriptionIndex = html.indexOf(
      m.account_profile_image_dropzone_description()
    )

    expect(imageIndex).toBeGreaterThan(-1)
    expect(dropzoneIndex).toBeGreaterThan(imageIndex)
    expect(changeButtonIndex).toBeGreaterThan(dropzoneIndex)
    expect(descriptionIndex).toBeGreaterThan(dropzoneIndex)
    expect(html).toContain("w-full")
    expect(html).toContain("border-dashed")
    expect(html).toContain("items-center")
    expect(html).toContain("justify-center")
    expect(html).toContain("text-muted-foreground")
    expect(html).toContain(m.account_profile_image_remove_button())
  })

  it("renders upload button inside the dropzone and default placeholder when user has no image", () => {
    const html = renderField({ imageUrl: null })

    const dropzoneIndex = html.indexOf('data-testid="profile-image-dropzone"')
    const uploadButtonIndex = html.indexOf(
      m.account_profile_image_upload_button(),
      dropzoneIndex
    )

    expect(dropzoneIndex).toBeGreaterThan(-1)
    expect(uploadButtonIndex).toBeGreaterThan(dropzoneIndex)
    expect(html).not.toContain("<img")
    expect(html).not.toContain(m.account_profile_image_remove_button())
  })

  it("displays an alert when errorMessage is provided", () => {
    const html = renderField({
      imageUrl: null,
      errorMessage: "Image size must not exceed 2 MB.",
    })

    expect(html).toContain('role="alert"')
    expect(html).toContain("Image size must not exceed 2 MB.")
  })
})
