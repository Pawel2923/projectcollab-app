import {
  useMutation,
  useQuery,
  type UseMutationResult,
  type UseQueryResult,
} from "@tanstack/react-query"
import type { Result } from "@/shared/result"
import { projectKeys } from "../../application/project-keys"
import {
  deleteProjectReportUseCase,
  downloadProjectReportUseCase,
  generateProjectReportUseCase,
  listProjectReportsUseCase,
  type DeleteProjectReportInput,
} from "../../application/use-cases/project-reports.use-cases"
import type { ProjectError } from "../../domain/errors/project-error"
import type { ProjectReport } from "../../domain/models/report"
import type { GenerateProjectReportCommand } from "../../domain/ports/report-gateway.port"

export function useProjectReportsQuery(
  projectId: number
): UseQueryResult<readonly ProjectReport[], ProjectError> {
  return useQuery({
    queryKey: projectKeys.reports(projectId),
    queryFn: async () => {
      const result = await listProjectReportsUseCase.execute(projectId)
      if (!result.ok) {
        throw result.error
      }
      return result.value
    },
    retry: (failureCount, error) => {
      if (error.kind === "not_found" || error.kind === "forbidden") {
        return false
      }
      return failureCount < 1
    },
  })
}

export function useGenerateProjectReportMutation(): UseMutationResult<
  Result<ProjectReport, ProjectError>,
  unknown,
  GenerateProjectReportCommand
> {
  return useMutation({
    mutationFn: (command: GenerateProjectReportCommand) =>
      generateProjectReportUseCase.execute(command),
  })
}

export function useDownloadProjectReportMutation(): UseMutationResult<
  Result<Blob, ProjectError>,
  unknown,
  number
> {
  return useMutation({
    mutationFn: (reportId: number) =>
      downloadProjectReportUseCase.execute(reportId),
  })
}

export function useDeleteProjectReportMutation(): UseMutationResult<
  Result<void, ProjectError>,
  unknown,
  DeleteProjectReportInput
> {
  return useMutation({
    mutationFn: (input: DeleteProjectReportInput) =>
      deleteProjectReportUseCase.execute(input),
  })
}
