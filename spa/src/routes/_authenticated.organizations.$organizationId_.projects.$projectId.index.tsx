import { createFileRoute, redirect } from "@tanstack/react-router"

export const Route = createFileRoute(
  "/_authenticated/organizations/$organizationId_/projects/$projectId/"
)({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: "/organizations/$organizationId/projects/$projectId/summary",
      params: {
        organizationId: params.organizationId,
        projectId: params.projectId,
      },
      replace: true,
    })
  },
})
