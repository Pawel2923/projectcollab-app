import * as React from "react"
import { renderToString } from "react-dom/server"
import { describe, expect, it, vi } from "vitest"
import {
  RolePermissionsOverviewTip,
  RolePermissionsTip,
  type RoleTipEntry,
} from "./role-permissions-tip"

vi.mock("@base-ui/react/popover", () => ({
  Popover: {
    Root: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Trigger: ({
      children,
      render,
      ...props
    }: React.ComponentProps<"button"> & {
      render?: React.ReactElement
    }) =>
      render ? (
        React.cloneElement(render, props, children)
      ) : (
        <button {...props}>{children}</button>
      ),
    Portal: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
    Positioner: ({ children }: { children?: React.ReactNode }) => (
      <div>{children}</div>
    ),
    Popup: (props: React.ComponentProps<"div">) => <div {...props} />,
    Close: ({ children }: { children?: React.ReactNode }) => <>{children}</>,
  },
}))

const ADMIN_TIP: RoleTipEntry = {
  label: "Admin",
  permissions: ["Manage settings", "Manage members"],
  inherited: "All Member permissions",
}

const MEMBER_TIP: RoleTipEntry = {
  label: "Member",
  permissions: ["View details"],
}

describe("RolePermissionsTip", () => {
  it("renders an accessible trigger button along with heading, permissions list, and inherited section", () => {
    const html = renderToString(
      <RolePermissionsTip
        tip={ADMIN_TIP}
        heading="Permissions for Admin"
        inheritedHeading="Inherited"
        triggerAriaLabel="Show permissions for Admin"
      />
    )

    expect(html).toContain('aria-label="Show permissions for Admin"')
    expect(html).toContain('type="button"')
    expect(html).toContain("Permissions for Admin")
    expect(html).toContain("Manage settings")
    expect(html).toContain("Manage members")
    expect(html).toContain("Inherited")
    expect(html).toContain("All Member permissions")
  })

  it("omits the inherited section when the role has no inherited permissions", () => {
    const html = renderToString(
      <RolePermissionsTip
        tip={MEMBER_TIP}
        heading="Permissions for Member"
        inheritedHeading="Inherited"
        triggerAriaLabel="Show permissions for Member"
      />
    )

    expect(html).toContain("View details")
    expect(html).not.toContain("Inherited")
  })
})

describe("RolePermissionsOverviewTip", () => {
  it("renders a comparison list of all provided roles with their permissions and inherited notes", () => {
    const html = renderToString(
      <RolePermissionsOverviewTip
        title="Organization roles"
        description="Overview of permissions granted by each organization role."
        inheritedHeading="Inherited"
        triggerAriaLabel="Compare organization roles"
        roles={[ADMIN_TIP, MEMBER_TIP]}
      />
    )

    expect(html).toContain('aria-label="Compare organization roles"')
    expect(html).toContain("Organization roles")
    expect(html).toContain(
      "Overview of permissions granted by each organization role."
    )
    expect(html).toContain("Admin")
    expect(html).toContain("Manage settings")
    expect(html).toContain("All Member permissions")
    expect(html).toContain("Member")
    expect(html).toContain("View details")
  })
})
