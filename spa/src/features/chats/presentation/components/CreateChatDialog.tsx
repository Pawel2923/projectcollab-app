import * as React from "react"
import { zodResolver } from "@hookform/resolvers/zod"
import { Check, Loader2, Search, User, Users, X } from "lucide-react"
import { Controller, useForm, useWatch } from "react-hook-form"
import {
  generateUserInitials,
  getUserDisplayName,
} from "@/features/authentication"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  Label,
  AppAvatar,
} from "@/shared/ui"
import {
  createGroupChatSchema,
  type CreateGroupChatFormData,
} from "../../application/validation/create-chat.schema"
import type { CreateChatError } from "../../domain/errors/chat-error"
import type {
  Chat,
  ChatParticipantCandidate,
  CreateDirectChatOutcome,
} from "../../domain/models/chat"
import { filterEligibleChatCandidates } from "../../domain/services/chat-permissions"
import { findExistingDirectChat } from "../../domain/services/chat-selection"

type CreateChatTab = "direct" | "group"

export interface CreateChatDialogProps {
  readonly open: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly currentUserId: number
  readonly currentUserEmail: string
  readonly candidates: readonly ChatParticipantCandidate[]
  readonly existingChats: readonly Chat[]
  readonly onCreateDirectChat: (payload: {
    readonly targetUserId: number
    readonly targetEmail: string
    readonly existingChats: readonly Chat[]
  }) => Promise<Result<CreateDirectChatOutcome, CreateChatError>>
  readonly onCreateGroupChat: (payload: {
    readonly currentUserEmail: string
    readonly name: string
    readonly memberEmails: readonly string[]
    readonly existingChats: readonly Chat[]
  }) => Promise<Result<Chat, CreateChatError>>
  readonly onChatReady: (chat: Chat) => void
}

function formatCreateChatError(error: CreateChatError): string {
  if (error.kind === "chat_name_conflict") {
    return m.chat_create_name_conflict()
  }
  return error.message || m.chat_create_error()
}

export function CreateChatDialog({
  open,
  onOpenChange,
  currentUserId,
  currentUserEmail,
  candidates,
  existingChats,
  onCreateDirectChat,
  onCreateGroupChat,
  onChatReady,
}: CreateChatDialogProps) {
  const [activeTab, setActiveTab] = React.useState<CreateChatTab>("direct")
  const [directSearch, setDirectSearch] = React.useState("")
  const [selectedDirectUserId, setSelectedDirectUserId] = React.useState<
    number | null
  >(null)
  const [directSubmitting, setDirectSubmitting] = React.useState(false)
  const [directError, setDirectError] = React.useState<string | null>(null)

  const [groupSearch, setGroupSearch] = React.useState("")
  const [groupServerError, setGroupServerError] = React.useState<string | null>(
    null
  )

  const {
    handleSubmit,
    setValue,
    reset,
    control,
    formState: { errors, isSubmitting: groupSubmitting },
  } = useForm<CreateGroupChatFormData>({
    resolver: zodResolver(createGroupChatSchema),
    defaultValues: { name: "", memberEmails: [] },
  })

  const watchedMemberEmails = useWatch({ control, name: "memberEmails" }) ?? []

  const eligibleDirectCandidates = React.useMemo(
    () => filterEligibleChatCandidates(candidates, currentUserId, directSearch),
    [candidates, currentUserId, directSearch]
  )

  const eligibleAllCandidates = React.useMemo(
    () => filterEligibleChatCandidates(candidates, currentUserId),
    [candidates, currentUserId]
  )

  const eligibleGroupCandidates = React.useMemo(
    () => filterEligibleChatCandidates(candidates, currentUserId, groupSearch),
    [candidates, currentUserId, groupSearch]
  )

  const candidateByEmail = React.useMemo(() => {
    const map = new Map<string, ChatParticipantCandidate>()
    for (const candidate of eligibleAllCandidates) {
      map.set(candidate.email, candidate)
    }
    return map
  }, [eligibleAllCandidates])

  const selectedDirectCandidate = React.useMemo(
    () =>
      eligibleAllCandidates.find((c) => c.userId === selectedDirectUserId) ??
      null,
    [eligibleAllCandidates, selectedDirectUserId]
  )

  const selectedDirectExistingChat = React.useMemo(
    () =>
      selectedDirectCandidate
        ? findExistingDirectChat(
            existingChats,
            currentUserId,
            selectedDirectCandidate.userId
          )
        : null,
    [existingChats, currentUserId, selectedDirectCandidate]
  )

  const resetAllState = () => {
    setActiveTab("direct")
    setDirectSearch("")
    setSelectedDirectUserId(null)
    setDirectError(null)
    setGroupSearch("")
    setGroupServerError(null)
    reset({ name: "", memberEmails: [] })
  }

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      resetAllState()
    }
    onOpenChange(nextOpen)
  }

  const handleDirectSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedDirectCandidate) {
      setDirectError(m.chat_create_direct_select_required())
      return
    }
    if (directSubmitting) {
      return
    }

    setDirectSubmitting(true)
    setDirectError(null)
    try {
      const result = await onCreateDirectChat({
        targetUserId: selectedDirectCandidate.userId,
        targetEmail: selectedDirectCandidate.email,
        existingChats,
      })
      if (result.ok) {
        const readyChat = result.value.chat
        handleOpenChange(false)
        onChatReady(readyChat)
        return
      }
      setDirectError(formatCreateChatError(result.error))
    } finally {
      setDirectSubmitting(false)
    }
  }

  const toggleGroupMember = (email: string) => {
    const next = watchedMemberEmails.includes(email)
      ? watchedMemberEmails.filter((item) => item !== email)
      : [...watchedMemberEmails, email]
    setValue("memberEmails", next, { shouldValidate: true })
  }

  const handleSelectAllGroupMembers = () => {
    const allEmails = eligibleAllCandidates.map((c) => c.email)
    setValue("memberEmails", allEmails, { shouldValidate: true })
  }

  const handleClearGroupMembers = () => {
    setValue("memberEmails", [], { shouldValidate: true })
  }

  const onGroupSubmit = async (data: CreateGroupChatFormData) => {
    setGroupServerError(null)
    const result = await onCreateGroupChat({
      currentUserEmail,
      name: data.name,
      memberEmails: data.memberEmails,
      existingChats,
    })

    if (result.ok) {
      const createdChat = result.value
      handleOpenChange(false)
      onChatReady(createdChat)
      return
    }

    setGroupServerError(formatCreateChatError(result.error))
  }

  const isBusy = directSubmitting || groupSubmitting

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{m.chat_create_dialog_title()}</DialogTitle>
          <DialogDescription>
            {m.chat_create_dialog_description()}
          </DialogDescription>
        </DialogHeader>

        <div
          role="tablist"
          aria-label={m.chat_create_dialog_title()}
          className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "direct"}
            disabled={isBusy}
            onClick={() => {
              setActiveTab("direct")
              setDirectError(null)
            }}
            className={cn(
              "flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              activeTab === "direct"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="size-4" aria-hidden="true" />
            <span>{m.chat_create_tab_direct()}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "group"}
            disabled={isBusy}
            onClick={() => {
              setActiveTab("group")
              setGroupServerError(null)
            }}
            className={cn(
              "flex items-center justify-center gap-2 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
              activeTab === "group"
                ? "bg-background text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Users className="size-4" aria-hidden="true" />
            <span>{m.chat_create_tab_group()}</span>
          </button>
        </div>

        {activeTab === "direct" ? (
          <form
            onSubmit={(event) => {
              void handleDirectSubmit(event)
            }}
            className="space-y-4"
          >
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                autoComplete="off"
                value={directSearch}
                onChange={(event) => setDirectSearch(event.target.value)}
                placeholder={m.chat_create_direct_search_placeholder()}
                className="pl-9"
                disabled={directSubmitting}
              />
            </div>

            <div className="max-h-64 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
              {eligibleDirectCandidates.length === 0 ? (
                <p className="px-3 py-6 text-center text-sm text-muted-foreground">
                  {m.chat_create_direct_no_candidates()}
                </p>
              ) : (
                eligibleDirectCandidates.map((candidate) => {
                  const isSelected = selectedDirectUserId === candidate.userId
                  const displayName = getUserDisplayName(candidate)
                  const hasExisting = Boolean(
                    findExistingDirectChat(
                      existingChats,
                      currentUserId,
                      candidate.userId
                    )
                  )
                  return (
                    <button
                      key={candidate.userId}
                      type="button"
                      disabled={directSubmitting}
                      onClick={() => {
                        setSelectedDirectUserId(candidate.userId)
                        setDirectError(null)
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                        isSelected && "bg-primary/10 text-foreground"
                      )}
                    >
                      <AppAvatar
                        initials={generateUserInitials(candidate)}
                        src={candidate.imageUrl ?? null}
                        size="small"
                        ariaLabel={displayName}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{displayName}</p>
                        {candidate.username && (
                          <p className="truncate text-xs text-muted-foreground">
                            {candidate.email}
                          </p>
                        )}
                      </div>
                      {hasExisting && (
                        <Badge variant="secondary" className="shrink-0">
                          {m.chat_create_direct_existing_badge()}
                        </Badge>
                      )}
                      {isSelected && (
                        <Check
                          className="size-4 shrink-0 text-primary"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  )
                })
              )}
            </div>

            {directError && (
              <p className="text-xs text-destructive" role="alert">
                {directError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={directSubmitting}
              >
                {m.chat_create_cancel()}
              </Button>
              <Button
                type="submit"
                disabled={!selectedDirectCandidate || directSubmitting}
              >
                {directSubmitting && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {directSubmitting
                    ? m.chat_create_submitting()
                    : selectedDirectExistingChat
                      ? m.chat_create_direct_open_button()
                      : m.chat_create_direct_start_button()}
                </span>
              </Button>
            </DialogFooter>
          </form>
        ) : (
          <form
            onSubmit={(event) => {
              void handleSubmit(onGroupSubmit)(event)
            }}
            noValidate
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label htmlFor="group-chat-name">
                {m.chat_create_group_name_label()}
              </Label>
              <Controller
                control={control}
                name="name"
                render={({ field }) => (
                  <Input
                    id="group-chat-name"
                    placeholder={m.chat_create_group_name_placeholder()}
                    autoComplete="off"
                    aria-invalid={errors.name ? "true" : undefined}
                    {...field}
                    value={field.value ?? ""}
                    name="group-chat-name"
                    disabled={groupSubmitting}
                  />
                )}
              />
              {errors.name && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label>{m.chat_create_group_members_label()}</Label>
                {eligibleAllCandidates.length > 0 && (
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      disabled={groupSubmitting}
                      onClick={handleSelectAllGroupMembers}
                    >
                      {m.chat_create_group_select_all()}
                    </Button>
                    {watchedMemberEmails.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        disabled={groupSubmitting}
                        onClick={handleClearGroupMembers}
                      >
                        {m.chat_create_group_clear_all()}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {watchedMemberEmails.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {watchedMemberEmails.map((email) => {
                    const candidate = candidateByEmail.get(email)
                    const label = candidate
                      ? getUserDisplayName(candidate)
                      : email
                    return (
                      <Badge
                        key={email}
                        variant="secondary"
                        className="gap-1 pr-1"
                      >
                        <span className="max-w-40 truncate">{label}</span>
                        <button
                          type="button"
                          disabled={groupSubmitting}
                          onClick={() => toggleGroupMember(email)}
                          aria-label={`Remove ${label}`}
                          className="rounded-full p-0.5 hover:bg-muted-foreground/20"
                        >
                          <X className="size-3" aria-hidden="true" />
                        </button>
                      </Badge>
                    )
                  })}
                </div>
              )}

              <div className="relative">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  type="search"
                  autoComplete="off"
                  value={groupSearch}
                  onChange={(event) => setGroupSearch(event.target.value)}
                  placeholder={m.chat_create_direct_search_placeholder()}
                  className="pl-9"
                  disabled={groupSubmitting}
                />
              </div>

              <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-border p-1.5">
                {eligibleGroupCandidates.length === 0 ? (
                  <p className="px-3 py-5 text-center text-sm text-muted-foreground">
                    {m.chat_create_direct_no_candidates()}
                  </p>
                ) : (
                  eligibleGroupCandidates.map((candidate) => {
                    const isChecked = watchedMemberEmails.includes(
                      candidate.email
                    )
                    const displayName = getUserDisplayName(candidate)
                    return (
                      <label
                        key={candidate.userId}
                        className={cn(
                          "flex cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-sm transition-colors hover:bg-muted",
                          isChecked && "bg-primary/10"
                        )}
                      >
                        <Checkbox
                          checked={isChecked}
                          disabled={groupSubmitting}
                          onCheckedChange={() =>
                            toggleGroupMember(candidate.email)
                          }
                        />
                        <AppAvatar
                          initials={generateUserInitials(candidate)}
                          src={candidate.imageUrl ?? null}
                          size="small"
                          ariaLabel={displayName}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{displayName}</p>
                          {candidate.username && (
                            <p className="truncate text-xs text-muted-foreground">
                              {candidate.email}
                            </p>
                          )}
                        </div>
                      </label>
                    )
                  })
                )}
              </div>

              {errors.memberEmails && (
                <p className="text-xs text-destructive" role="alert">
                  {errors.memberEmails.message}
                </p>
              )}
            </div>

            {groupServerError && (
              <p className="text-xs text-destructive" role="alert">
                {groupServerError}
              </p>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
                disabled={groupSubmitting}
              >
                {m.chat_create_cancel()}
              </Button>
              <Button type="submit" disabled={groupSubmitting}>
                {groupSubmitting && (
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {groupSubmitting
                    ? m.chat_create_submitting()
                    : m.chat_create_group_submit()}
                </span>
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}
