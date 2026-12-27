import { InfoIcon } from "lucide-react"
import { cn } from "@/shared/lib/utils"
import { Button } from "./button"
import { Popover, PopoverContent, PopoverTrigger } from "./popover"

export interface RoleTipEntry {
  readonly label: string
  readonly permissions: readonly string[]
  readonly inherited?: string
}

export interface RolePermissionsTipProps {
  readonly tip: RoleTipEntry
  readonly heading: string
  readonly inheritedHeading: string
  readonly triggerAriaLabel: string
  readonly side?: "top" | "right" | "bottom" | "left"
  readonly align?: "start" | "center" | "end"
  readonly className?: string
}

export function RolePermissionsTip({
  tip,
  heading,
  inheritedHeading,
  triggerAriaLabel,
  side = "right",
  align = "center",
  className,
}: RolePermissionsTipProps) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={triggerAriaLabel}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn(
              "text-muted-foreground hover:text-foreground",
              className
            )}
          />
        }
      >
        <InfoIcon className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className="w-72 space-y-2.5 p-3.5 text-sm"
      >
        <p className="font-semibold text-foreground">{heading}</p>
        <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed text-muted-foreground">
          {tip.permissions.map((permission) => (
            <li key={permission}>{permission}</li>
          ))}
        </ul>
        {tip.inherited && (
          <div className="space-y-1 border-t border-border pt-2">
            <p className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {inheritedHeading}
            </p>
            <p className="text-xs text-foreground">{tip.inherited}</p>
          </div>
        )}
      </PopoverContent>
    </Popover>
  )
}

export interface RolePermissionsOverviewTipProps {
  readonly title: string
  readonly description?: string
  readonly inheritedHeading: string
  readonly triggerAriaLabel: string
  readonly roles: readonly RoleTipEntry[]
  readonly side?: "top" | "right" | "bottom" | "left"
  readonly align?: "start" | "center" | "end"
  readonly className?: string
}

export function RolePermissionsOverviewTip({
  title,
  description,
  inheritedHeading,
  triggerAriaLabel,
  roles,
  side = "bottom",
  align = "start",
  className,
}: RolePermissionsOverviewTipProps) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={triggerAriaLabel}
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className={cn(
              "text-muted-foreground hover:text-foreground",
              className
            )}
          />
        }
      >
        <InfoIcon className="size-3.5" aria-hidden="true" />
      </PopoverTrigger>
      <PopoverContent
        side={side}
        align={align}
        className="max-h-[min(28rem,calc(100dvh-4rem))] w-80 overflow-y-auto p-4 text-sm sm:w-96"
      >
        <div className="space-y-3">
          <div className="space-y-1">
            <p className="font-semibold text-foreground">{title}</p>
            {description && (
              <p className="text-xs text-muted-foreground">{description}</p>
            )}
          </div>
          <div className="divide-y divide-border">
            {roles.map((role) => (
              <div
                key={role.label}
                className="space-y-1.5 py-2.5 first:pt-0 last:pb-0"
              >
                <p className="text-xs font-semibold text-foreground">
                  {role.label}
                </p>
                <ul className="list-disc space-y-0.5 pl-4 text-xs leading-relaxed text-muted-foreground">
                  {role.permissions.map((permission) => (
                    <li key={permission}>{permission}</li>
                  ))}
                </ul>
                {role.inherited && (
                  <p className="text-[11px] text-muted-foreground">
                    <span className="font-medium text-foreground">
                      {inheritedHeading}:
                    </span>{" "}
                    {role.inherited}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
