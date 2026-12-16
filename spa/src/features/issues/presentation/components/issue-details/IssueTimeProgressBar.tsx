import { m } from "@/paraglide/messages"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui"
import { formatEstimatedTime } from "../../../domain/services/estimated-time"
import { calculateIssueTimeProgress } from "../../../domain/services/time-progress"

export interface IssueTimeProgressBarProps {
  readonly loggedMinutes: number | null
  readonly estimatedMinutes: number | null
}

export function IssueTimeProgressBar({
  loggedMinutes,
  estimatedMinutes,
}: IssueTimeProgressBarProps) {
  const progress = calculateIssueTimeProgress(loggedMinutes, estimatedMinutes)
  const displayPercent = progress ?? 0

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <div className="space-y-1 pt-0.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>{m.issue_detail_time_progress_label()}</span>
              <span className="tabular-nums">
                {formatEstimatedTime(loggedMinutes ?? 0)} /{" "}
                {formatEstimatedTime(estimatedMinutes ?? 0)}
              </span>
            </div>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={displayPercent}
              aria-label={m.issue_detail_time_progress_label()}
              className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div
                className="h-full rounded-full bg-primary transition-all"
                style={{ width: `${displayPercent}%` }}
              />
            </div>
          </div>
        }
      />
      <TooltipContent>
        {m.issue_detail_time_progress_tooltip({
          percent: String(displayPercent),
        })}
      </TooltipContent>
    </Tooltip>
  )
}
