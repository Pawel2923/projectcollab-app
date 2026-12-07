import { Link } from "@tanstack/react-router"
import {
  Activity,
  ArrowRight,
  MessageSquare,
  RefreshCw,
  Users,
} from "lucide-react"
import { useUserContext } from "@/features/authentication"
import { isDefaultGeneralChatName } from "@/features/chats"
import { m } from "@/paraglide/messages"
import { parseUtcInstant, type UtcIsoString } from "@/shared/datetime"
import { getAppLocale } from "@/shared/i18n"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  PageHeader,
} from "@/shared/ui"
import type {
  OrganizationChatSummary,
  OrganizationChatType,
  OrganizationProjectSummary,
} from "../../domain/models/organization"
import {
  useOrganizationMembersQuery,
  useOrganizationRecentChatsQuery,
  useOrganizationRecentProjectsQuery,
} from "../hooks/use-organizations"

export interface OrganizationOverviewViewProps {
  readonly organizationId: number
}

function formatMemberCount(count: number): string {
  if (count === 1) {
    return m.organizations_member_count_one()
  }
  return m.organizations_member_count_other({ count: String(count) })
}

function formatChatType(type: OrganizationChatType): string {
  switch (type) {
    case "direct":
      return m.org_overview_chat_type_direct()
    case "group":
      return m.org_overview_chat_type_group()
    case "general":
    default:
      return m.org_overview_chat_type_general()
  }
}

function formatRelativeTime(isoDate: UtcIsoString): string | null {
  const parsed = parseUtcInstant(isoDate)
  if (parsed === null) {
    return null
  }

  const diffSeconds = Math.round((parsed.getTime() - Date.now()) / 1000)
  const absSeconds = Math.abs(diffSeconds)
  const locale = getAppLocale()
  const formatter = new Intl.RelativeTimeFormat(locale, { numeric: "auto" })

  if (absSeconds < 60) {
    return formatter.format(diffSeconds, "second")
  }
  const diffMinutes = Math.round(diffSeconds / 60)
  if (Math.abs(diffMinutes) < 60) {
    return formatter.format(diffMinutes, "minute")
  }
  const diffHours = Math.round(diffMinutes / 60)
  if (Math.abs(diffHours) < 24) {
    return formatter.format(diffHours, "hour")
  }
  const diffDays = Math.round(diffHours / 24)
  if (Math.abs(diffDays) < 30) {
    return formatter.format(diffDays, "day")
  }
  const diffMonths = Math.round(diffDays / 30)
  if (Math.abs(diffMonths) < 12) {
    return formatter.format(diffMonths, "month")
  }
  return formatter.format(Math.round(diffMonths / 12), "year")
}

function ProjectSummaryCard({
  organizationId,
  project,
}: {
  readonly organizationId: number
  readonly project: OrganizationProjectSummary
}) {
  return (
    <Card className="relative transition-colors hover:bg-hover">
      <Link
        aria-label={m.org_overview_project_open_aria_label({
          name: project.name,
        })}
        className="absolute inset-0 z-10 rounded-xl"
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(organizationId),
          projectId: String(project.id),
        }}
      />
      <CardHeader className="pointer-events-none relative">
        <CardTitle className="text-xl">{project.name}</CardTitle>
        <CardDescription>{m.org_overview_project_subtitle()}</CardDescription>
      </CardHeader>
      <CardContent className="pointer-events-none relative">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="size-4" aria-hidden="true" />
          <span>{formatMemberCount(project.memberCount)}</span>
        </div>
      </CardContent>
    </Card>
  )
}

const GENERATED_DM_NAME_PATTERN = /^__dm__:\d+:\d+(?::.+)?$/

function resolveChatSummaryDisplayName(
  chat: OrganizationChatSummary,
  currentUserId: number | null
): string {
  if (chat.type === "general" && isDefaultGeneralChatName(chat.name)) {
    return m.chat_general_default_name()
  }

  const trimmedName = chat.name.trim()
  if (
    chat.type !== "direct" ||
    (trimmedName.length > 0 && !GENERATED_DM_NAME_PATTERN.test(trimmedName))
  ) {
    return chat.name
  }

  const others = (chat.participants ?? []).filter(
    (participant) => currentUserId === null || participant.id !== currentUserId
  )
  if (others.length === 0) {
    return chat.name || m.org_overview_chat_type_direct()
  }

  const labels = others.map((user) => user.username?.trim() || user.email)
  return labels.length <= 3
    ? labels.join(", ")
    : `${labels.slice(0, 3).join(", ")}...`
}

function ChatSummaryCard({
  organizationId,
  chat,
  currentUserId,
}: {
  readonly organizationId: number
  readonly chat: OrganizationChatSummary
  readonly currentUserId: number | null
}) {
  const displayName = resolveChatSummaryDisplayName(chat, currentUserId)
  const relativeTime = chat.lastMessageAt
    ? formatRelativeTime(chat.lastMessageAt)
    : null

  return (
    <Card className="relative transition-colors hover:bg-hover">
      <Link
        aria-label={m.org_overview_chat_open_aria_label({ name: displayName })}
        className="absolute inset-0 z-10 rounded-xl"
        to="/organizations/$organizationId/chats/$chatId"
        params={{
          organizationId: String(organizationId),
          chatId: String(chat.id),
        }}
      />
      <CardHeader className="pointer-events-none relative">
        <CardTitle className="text-base">{displayName}</CardTitle>
        <CardDescription className="flex flex-wrap items-center gap-2">
          <MessageSquare className="size-3.5" aria-hidden="true" />
          <span>{formatChatType(chat.type)}</span>
          {relativeTime && chat.lastMessageAt && (
            <>
              <span aria-hidden="true">•</span>
              <time dateTime={chat.lastMessageAt}>{relativeTime}</time>
            </>
          )}
        </CardDescription>
      </CardHeader>
    </Card>
  )
}

export function OrganizationOverviewView({
  organizationId,
}: OrganizationOverviewViewProps) {
  const userContext = useUserContext()
  const currentUserId = userContext?.user?.id ?? null
  const projectsQuery = useOrganizationRecentProjectsQuery(organizationId, 6)
  const membersQuery = useOrganizationMembersQuery(organizationId)
  const chatsQuery = useOrganizationRecentChatsQuery(organizationId, 5)

  const recentProjects = projectsQuery.data?.items ?? []
  const totalProjects = projectsQuery.data?.totalItems ?? 0
  const totalMembers = membersQuery.data?.length ?? 0
  const recentChats = chatsQuery.data?.items ?? []

  return (
    <div className="mx-auto w-full max-w-screen-2xl space-y-8 p-4 md:p-6">
      <PageHeader
        title={m.org_overview_title()}
        description={m.org_overview_description()}
      />

      {/* Stats overview */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {m.org_overview_stats_projects_title()}
            </CardTitle>
            <Activity
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            {projectsQuery.isLoading ? (
              <div
                className="h-8 w-16 animate-pulse rounded bg-muted"
                aria-busy="true"
              />
            ) : (
              <div className="text-2xl font-bold">{totalProjects}</div>
            )}
            <p className="text-xs text-muted-foreground">
              {m.org_overview_stats_projects_subtitle()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {m.org_overview_stats_members_title()}
            </CardTitle>
            <Users
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            {membersQuery.isLoading ? (
              <div
                className="h-8 w-16 animate-pulse rounded bg-muted"
                aria-busy="true"
              />
            ) : (
              <div className="text-2xl font-bold">{totalMembers}</div>
            )}
            <p className="text-xs text-muted-foreground">
              {m.org_overview_stats_members_subtitle()}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              {m.org_overview_stats_chats_title()}
            </CardTitle>
            <MessageSquare
              className="size-4 text-muted-foreground"
              aria-hidden="true"
            />
          </CardHeader>
          <CardContent>
            {chatsQuery.isLoading ? (
              <div
                className="h-8 w-16 animate-pulse rounded bg-muted"
                aria-busy="true"
              />
            ) : (
              <div className="text-2xl font-bold">{recentChats.length}</div>
            )}
            <p className="text-xs text-muted-foreground">
              {m.org_overview_stats_chats_subtitle()}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent projects */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">
            {m.org_overview_recent_projects_title()}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            render={
              <Link
                to="/organizations/$organizationId/projects"
                params={{ organizationId: String(organizationId) }}
              />
            }
          >
            <span>{m.org_overview_view_all()}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        {projectsQuery.isLoading ? (
          <div
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            aria-busy="true"
          >
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-32 animate-pulse rounded-xl border bg-card/60 p-6"
              />
            ))}
          </div>
        ) : projectsQuery.isError ? (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
              <p className="text-sm text-destructive">
                {m.org_overview_projects_load_error()}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void projectsQuery.refetch()}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>{m.organizations_retry_button()}</span>
              </Button>
            </CardContent>
          </Card>
        ) : recentProjects.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {recentProjects.slice(0, 6).map((project) => (
              <ProjectSummaryCard
                key={project.id}
                organizationId={organizationId}
                project={project}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-8">
              <p className="text-muted-foreground">
                {m.org_overview_no_projects()}
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Recent chats */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-semibold">
            {m.org_overview_recent_chats_title()}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            render={
              <Link
                to="/organizations/$organizationId/chats"
                params={{ organizationId: String(organizationId) }}
              />
            }
          >
            <span>{m.org_overview_view_all()}</span>
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>

        {chatsQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2" aria-busy="true">
            {[1, 2].map((slot) => (
              <div
                key={slot}
                className="h-24 animate-pulse rounded-xl border bg-card/60 p-6"
              />
            ))}
          </div>
        ) : chatsQuery.isError ? (
          <Card>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 py-6">
              <p className="text-sm text-destructive">
                {m.org_overview_chats_load_error()}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void chatsQuery.refetch()}
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>{m.organizations_retry_button()}</span>
              </Button>
            </CardContent>
          </Card>
        ) : recentChats.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {recentChats.slice(0, 4).map((chat) => (
              <ChatSummaryCard
                key={chat.id}
                organizationId={organizationId}
                chat={chat}
                currentUserId={currentUserId}
              />
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-8">
              <p className="text-muted-foreground">
                {m.org_overview_no_chats()}
              </p>
            </CardContent>
          </Card>
        )}
      </section>
    </div>
  )
}
