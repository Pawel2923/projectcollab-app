import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { SYMFONY_VIOLATION_CODES } from "@/shared/api"
import {
  createForbiddenOrganizationError,
  createOrganizationValidationError,
  createUnexpectedOrganizationError,
} from "../../domain/errors/organization-error"
import {
  applyUpdateOrganizationNameError,
  UpdateOrganizationNameForm,
} from "./UpdateOrganizationNameForm"

describe("UpdateOrganizationNameForm", () => {
  it("renders rename form card with current organization name and submit button", () => {
    const html = renderToString(
      <UpdateOrganizationNameForm
        organizationId={10}
        currentName="Acme Engineering"
      />
    )

    expect(html).toContain(m.org_settings_rename_title())
    expect(html).toContain(m.org_settings_rename_label())
    expect(html).toContain('id="organization-settings-name"')
    expect(html).toContain('name="organization-settings-name"')
    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="name"')
    expect(html).not.toContain('autoComplete="organization"')
    expect(html).toContain('value="Acme Engineering"')
    expect(html).toContain(m.org_settings_rename_submit())
  })

  it("maps validation_error name violations to the name field error", () => {
    const setError = vi.fn()

    applyUpdateOrganizationNameError(
      createOrganizationValidationError([
        {
          propertyPath: "name",
          message: "This value should not be blank.",
          code: SYMFONY_VIOLATION_CODES.NOT_BLANK,
        },
      ]),
      setError
    )

    expect(setError).toHaveBeenCalledWith("name", {
      message: m.validation_not_blank(),
    })
  })

  it("maps forbidden and unexpected errors to root form error", () => {
    const setError = vi.fn()

    applyUpdateOrganizationNameError(
      createForbiddenOrganizationError(),
      setError
    )
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.org_settings_rename_forbidden(),
    })

    setError.mockReset()
    applyUpdateOrganizationNameError(
      createUnexpectedOrganizationError("Boom"),
      setError
    )
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.org_settings_rename_error(),
    })
  })
})
