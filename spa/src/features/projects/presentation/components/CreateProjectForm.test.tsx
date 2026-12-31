import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { getLocaleLabel, setAppLocale } from "@/shared/i18n"
import {
  createForbiddenProjectError,
  createProjectValidationError,
  createUnexpectedProjectError,
} from "../../domain/errors/project-error"
import { applyCreateProjectError, CreateProjectForm } from "./CreateProjectForm"

describe("applyCreateProjectError", () => {
  it("maps field validation error onto name field", () => {
    const setError = vi.fn()

    applyCreateProjectError(
      createProjectValidationError([
        { propertyPath: "name", message: "Name is taken" },
      ]),
      setError
    )

    expect(setError).toHaveBeenCalledWith("name", {
      message: m.validation_invalid_value(),
    })
  })

  it("maps field validation error onto locale field", () => {
    const setError = vi.fn()

    applyCreateProjectError(
      createProjectValidationError([
        { propertyPath: "locale", message: "Unsupported locale" },
      ]),
      setError
    )

    expect(setError).toHaveBeenCalledWith("locale", {
      message: m.validation_invalid_value(),
    })
  })

  it("maps forbidden error onto root with localized message", () => {
    const setError = vi.fn()

    applyCreateProjectError(createForbiddenProjectError("Denied"), setError)

    expect(setError).toHaveBeenCalledWith("root", {
      message: m.projects_create_forbidden(),
    })
  })

  it("maps unexpected error onto root with generic localized message", () => {
    const setError = vi.fn()

    applyCreateProjectError(createUnexpectedProjectError("Oops"), setError)

    expect(setError).toHaveBeenCalledWith("root", {
      message: m.projects_create_error(),
    })
  })
})

describe("CreateProjectForm", () => {
  it("renders optional locale selector pre-filled with user's current locale", async () => {
    await setAppLocale("en", { reload: false })

    const html = renderToString(<CreateProjectForm organizationId={5} />)

    expect(html).toContain(m.projects_create_locale_label())
    expect(html).toContain(getLocaleLabel("en"))
    expect(html).toContain('id="project-name"')
    expect(html).toContain('name="project-name"')
    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="name"')
  })
})
