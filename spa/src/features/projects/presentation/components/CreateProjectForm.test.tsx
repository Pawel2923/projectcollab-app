import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import {
  createForbiddenProjectError,
  createProjectValidationError,
  createUnexpectedProjectError,
} from "../../domain/errors/project-error"
import { applyCreateProjectError } from "./CreateProjectForm"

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
