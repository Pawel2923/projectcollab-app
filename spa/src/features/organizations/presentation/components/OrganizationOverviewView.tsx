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
  AppAvatar,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardTitle,
  InteractiveCard,
  InteractiveCardContent,
  InteractiveCardHeader,
  InteractiveCardLink,
  PageHeader,
  StaticCard,
  SummaryCard,
} from "@/shared/ui"
import type {
  OrganizationChatSummary,
  OrganizationChatType,
  OrganizationProjectSummary,
} from "../../domain/models/organization"
import { generateOrganizationAcronym } from "../../domain/services/organization-filtering"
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
    <InteractiveCard>
      <InteractiveCardLink
        aria-label={m.org_overview_project_open_aria_label({
          name: project.name,
        })}
        to="/organizations/$organizationId/projects/$projectId/summary"
        params={{
          organizationId: String(organizationId),
          projectId: String(project.id),
        }}
      />
      <InteractiveCardHeader>
        <div className="flex min-w-0 items-center gap-3">
          <AppAvatar
            initials={generateOrganizationAcronym(project.name)}
            src={project.imageUrl ?? null}
            size="large"
            isCircle={false}
            ariaHidden
          />
          <div className="min-w-0">
            <CardTitle className="truncate text-xl">{project.name}</CardTitle>
            <CardDescription>
              {m.org_overview_project_subtitle()}
            </CardDescription>
          </div>
        </div>
      </InteractiveCardHeader>
      <InteractiveCardContent>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Users className="size-4" aria-hidden="true" />
          <span>{formatMemberCount(project.memberCount)}</span>
        </div>
      </InteractiveCardContent>
    </InteractiveCard>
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
    <InteractiveCard>
      <InteractiveCardLink
        aria-label={m.org_overview_chat_open_aria_label({ name: displayName })}
        to="/organizations/$organizationId/chats/$chatId"
        params={{
          organizationId: String(organizationId),
          chatId: String(chat.id),
        }}
      />
      <InteractiveCardHeader>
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
      </InteractiveCardHeader>
    </InteractiveCard>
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
        <SummaryCard
          title={m.org_overview_stats_projects_title()}
          icon={<Activity className="size-4" />}
          value={totalProjects}
          description={m.org_overview_stats_projects_subtitle()}
          isLoading={projectsQuery.isLoading}
        />

        <SummaryCard
          title={m.org_overview_stats_members_title()}
          icon={<Users className="size-4" />}
          value={totalMembers}
          description={m.org_overview_stats_members_subtitle()}
          isLoading={membersQuery.isLoading}
        />

        <SummaryCard
          title={m.org_overview_stats_chats_title()}
          icon={<MessageSquare className="size-4" />}
          value={recentChats.length}
          description={m.org_overview_stats_chats_subtitle()}
          isLoading={chatsQuery.isLoading}
        />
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
          <StaticCard>
            <CardContent className="flex flex-col items-center justify-center py-8">
              <p className="text-muted-foreground">
                {m.org_overview_no_projects()}
              </p>
            </CardContent>
          </StaticCard>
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
          <StaticCard>
            <CardContent className="flex flex-col items-center justify-center py-8">
              <p className="text-muted-foreground">
                {m.org_overview_no_chats()}
              </p>
            </CardContent>
          </StaticCard>
        )}
      </section>
    </div>
  )
}
