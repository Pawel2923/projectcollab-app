import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import { m } from "@/paraglide/messages"
import { SYMFONY_VIOLATION_CODES } from "@/shared/api"
import {
  createForbiddenProjectError,
  createProjectValidationError,
  createUnexpectedProjectError,
} from "../../domain/errors/project-error"
import type { Project } from "../../domain/models/project"
import {
  applyUpdateProjectNameError,
  UpdateProjectNameForm,
} from "./UpdateProjectNameForm"

const PROJECT: Project = {
  id: 11,
  organizationId: 1,
  name: "Web Platform",
  isArchived: false,
  memberCount: 2,
}

describe("UpdateProjectNameForm", () => {
  it("renders rename form card with current project name and submit button", () => {
    const html = renderToString(
      <UpdateProjectNameForm organizationId={1} project={PROJECT} />
    )

    expect(html).toContain(m.project_settings_name_title())
    expect(html).toContain(m.project_settings_name_label())
    expect(html).toContain('id="project-settings-name"')
    expect(html).toContain('name="project-settings-name"')
    expect(html).toContain('autoComplete="off"')
    expect(html).toContain('data-1p-ignore="true"')
    expect(html).not.toContain('name="name"')
    expect(html).toContain('value="Web Platform"')
    expect(html).toContain(m.project_settings_name_submit())
  })

  it("maps validation_error name violations to the name field error", () => {
    const setError = vi.fn()

    applyUpdateProjectNameError(
      createProjectValidationError([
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

    applyUpdateProjectNameError(createForbiddenProjectError(), setError)
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.project_settings_name_forbidden(),
    })

    setError.mockReset()
    applyUpdateProjectNameError(createUnexpectedProjectError("Boom"), setError)
    expect(setError).toHaveBeenCalledWith("root", {
      message: m.project_settings_name_error(),
    })
  })
})
