import { describe, expect, it, vi } from "vitest"
import { renderToString } from "react-dom/server"
import { m } from "@/paraglide/messages"
import { SYMFONY_VIOLATION_CODES } from "@/shared/api"
import {
  createForbiddenOrganizationError,
  createOrganizationValidationError,
} from "../../domain/errors/organization-error"
import {
  applyCreateOrganizationError,
  CreateOrganizationForm,
} from "./CreateOrganizationForm"

describe("CreateOrganizationForm", () => {
  it("renders title, description, organization name input, and submit button", () => {
    const html = renderToString(<CreateOrganizationForm />)

    expect(html).toContain(m.organizations_create_title())
    expect(html).toContain(m.organizations_create_description())
    expect(html).toContain(m.organizations_create_name_label())
    expect(html).toContain('id="organization-name"')
    expect(html).toContain('name="organization-name"')
    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="name"')
    expect(html).not.toContain('autoComplete="organization"')
    expect(html).toContain(
      `placeholder="${m.organizations_create_name_placeholder()}"`
    )
    expect(html).toContain(m.organizations_create_submit())
  })

  describe("applyCreateOrganizationError", () => {
    it("maps name validation violation to translated name field error", () => {
      const setError = vi.fn()
      applyCreateOrganizationError(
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

    it("maps non-name validation violation to root form error", () => {
      const setError = vi.fn()
      applyCreateOrganizationError(
        createOrganizationValidationError([
          {
            propertyPath: "other",
            message: "This value is too long.",
            code: SYMFONY_VIOLATION_CODES.LENGTH_TOO_LONG,
          },
        ]),
        setError
      )

      expect(setError).toHaveBeenCalledWith("root", {
        message: m.validation_too_long(),
      })
    })

    it("maps forbidden and unexpected errors to generic create error message", () => {
      const setError = vi.fn()
      applyCreateOrganizationError(createForbiddenOrganizationError(), setError)

      expect(setError).toHaveBeenCalledWith("root", {
        message: m.organizations_create_error(),
      })
    })
  })
})
