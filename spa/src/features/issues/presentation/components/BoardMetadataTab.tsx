import * as React from "react"
import { createPortal } from "react-dom"
import {
  closestCenter,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type Modifier,
} from "@dnd-kit/core"
import {
  EditIcon,
  GripVertical,
  Loader2,
  PlusIcon,
  Trash2Icon,
} from "lucide-react"
import type { z } from "zod"
import { m } from "@/paraglide/messages"
import { cn } from "@/shared/lib/utils"
import type { Result } from "@/shared/result"
import { Button, Input } from "@/shared/ui"
import type { IssueError } from "../../domain/errors/issue-error"

export interface MetadataItem {
  readonly id: number
  readonly value: string
}

export interface BoardMetadataTabLabels {
  readonly addHeading: string
  readonly placeholder: string
  readonly existingHeading: string
  readonly emptyMessage: string
  readonly addAriaLabel: string
  readonly editAriaLabel: (name: string) => string
  readonly deleteAriaLabel: (name: string) => string
  readonly dragAriaLabel?: (name: string) => string
  readonly dragHint?: string
  readonly genericError: string
}

export interface BoardMetadataTabProps {
  readonly items: readonly MetadataItem[]
  readonly schema: z.ZodType<{ value: string }>
  readonly labels: BoardMetadataTabLabels
  readonly isBusy: boolean
  readonly onAdd: (value: string) => Promise<Result<unknown, IssueError>>
  readonly onUpdate: (
    id: number,
    value: string
  ) => Promise<Result<unknown, IssueError>>
  readonly onDelete: (id: number) => Promise<Result<unknown, IssueError>>
  readonly onReorder?: (activeId: number, overId: number) => void
}

interface DraggableMetadataRowProps {
  readonly item: MetadataItem
  readonly isEditing: boolean
  readonly isBusy: boolean
  readonly dragAriaLabel: string
  readonly children: React.ReactNode
}

const statusCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args)
  if (pointerCollisions.length > 0) {
    return pointerCollisions
  }
  return closestCenter(args)
}

const restrictToVerticalAxis: Modifier = ({ transform }) => ({
  ...transform,
  x: 0,
})

function DraggableMetadataRow({
  item,
  isEditing,
  isBusy,
  dragAriaLabel,
  children,
}: DraggableMetadataRowProps) {
  const {
    attributes,
    listeners,
    setActivatorNodeRef,
    setNodeRef: setDragRef,
    isDragging,
  } = useDraggable({
    id: `drag-${item.id}`,
    data: { itemId: item.id },
    disabled: isBusy || isEditing,
  })

  const { isOver, setNodeRef: setDropRef } = useDroppable({
    id: `drop-${item.id}`,
    data: { itemId: item.id },
  })

  const setCombinedRef = React.useCallback(
    (node: HTMLDivElement | null) => {
      setDragRef(node)
      setDropRef(node)
    },
    [setDragRef, setDropRef]
  )

  return (
    <div
      ref={setCombinedRef}
      data-testid={`metadata-row-${item.id}`}
      className={cn(
        "flex items-center gap-2 rounded-md transition-colors",
        isDragging && "opacity-40",
        isOver && !isDragging && "bg-tertiary/60 ring-2 ring-primary/50"
      )}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        data-testid={`metadata-drag-handle-${item.id}`}
        aria-label={dragAriaLabel}
        disabled={isBusy || isEditing}
        className="flex h-8 w-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
        {...listeners}
        {...attributes}
      >
        <GripVertical className="size-4" aria-hidden="true" />
      </button>
      {children}
    </div>
  )
}

export function BoardMetadataTab({
  items,
  schema,
  labels,
  isBusy,
  onAdd,
  onUpdate,
  onDelete,
  onReorder,
}: BoardMetadataTabProps) {
  const [newValue, setNewValue] = React.useState("")
  const [editingId, setEditingId] = React.useState<number | null>(null)
  const [editingValue, setEditingValue] = React.useState("")
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [activeDragItem, setActiveDragItem] =
    React.useState<MetadataItem | null>(null)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 4,
      },
    }),
    useSensor(KeyboardSensor)
  )

  const handleAdd = async () => {
    setErrorMessage(null)
    const parsed = schema.safeParse({ value: newValue })
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? labels.genericError)
      return
    }

    const result = await onAdd(parsed.data.value)
    if (result.ok) {
      setNewValue("")
    } else {
      setErrorMessage(result.error.message || labels.genericError)
    }
  }

  const handleUpdate = async (id: number) => {
    setErrorMessage(null)
    const parsed = schema.safeParse({ value: editingValue })
    if (!parsed.success) {
      setErrorMessage(parsed.error.issues[0]?.message ?? labels.genericError)
      return
    }

    const result = await onUpdate(id, parsed.data.value)
    if (result.ok) {
      setEditingId(null)
      setEditingValue("")
    } else {
      setErrorMessage(result.error.message || labels.genericError)
    }
  }

  const handleDelete = async (id: number) => {
    setErrorMessage(null)
    const result = await onDelete(id)
    if (!result.ok) {
      setErrorMessage(labels.genericError)
    }
  }

  const handleDragStart = (event: DragStartEvent) => {
    const activeId = (
      event.active.data.current as { itemId?: number } | undefined
    )?.itemId
    setActiveDragItem(
      typeof activeId === "number"
        ? (items.find((item) => item.id === activeId) ?? null)
        : null
    )
  }

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragItem(null)
    if (!onReorder || !event.over) {
      return
    }
    const activeId = (
      event.active.data.current as { itemId?: number } | undefined
    )?.itemId
    const overId = (event.over.data.current as { itemId?: number } | undefined)
      ?.itemId
    if (
      typeof activeId === "number" &&
      typeof overId === "number" &&
      activeId !== overId
    ) {
      onReorder(activeId, overId)
    }
  }

  const renderRowInner = (item: MetadataItem) =>
    editingId === item.id ? (
      <>
        <Input
          value={editingValue}
          autoComplete="off"
          disabled={isBusy}
          aria-label={labels.editAriaLabel(item.value)}
          onChange={(event) => setEditingValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault()
              void handleUpdate(item.id)
            } else if (event.key === "Escape") {
              setEditingId(null)
              setEditingValue("")
            }
          }}
        />
        <Button
          type="button"
          size="sm"
          disabled={isBusy}
          onClick={() => void handleUpdate(item.id)}
        >
          {m.board_settings_save()}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isBusy}
          onClick={() => {
            setEditingId(null)
            setEditingValue("")
          }}
        >
          {m.board_settings_cancel()}
        </Button>
      </>
    ) : (
      <>
        <div className="flex-1 truncate rounded-md border border-border px-3 py-1.5 text-sm">
          {item.value}
        </div>
        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={isBusy}
          aria-label={labels.editAriaLabel(item.value)}
          onClick={() => {
            setErrorMessage(null)
            setEditingId(item.id)
            setEditingValue(item.value)
          }}
        >
          <EditIcon className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          size="icon-sm"
          variant="destructive"
          disabled={isBusy}
          aria-label={labels.deleteAriaLabel(item.value)}
          onClick={() => void handleDelete(item.id)}
        >
          <Trash2Icon className="size-4" aria-hidden="true" />
        </Button>
      </>
    )

  return (
    <div className="space-y-4">
      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive"
        >
          {errorMessage}
        </p>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-medium">{labels.addHeading}</h3>
        <div className="flex gap-2">
          <Input
            placeholder={labels.placeholder}
            aria-label={labels.addHeading}
            autoComplete="off"
            value={newValue}
            disabled={isBusy}
            onChange={(event) => setNewValue(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault()
                void handleAdd()
              }
            }}
          />
          <Button
            type="button"
            onClick={() => void handleAdd()}
            disabled={isBusy || !newValue.trim()}
            aria-label={labels.addAriaLabel}
          >
            {isBusy ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <PlusIcon className="size-4" aria-hidden="true" />
            )}
          </Button>
        </div>
      </div>

      <div className="space-y-2">
        <div className="space-y-0.5">
          <h3 className="text-sm font-medium">{labels.existingHeading}</h3>
          {onReorder && labels.dragHint && items.length > 1 && (
            <p className="text-xs text-muted-foreground">{labels.dragHint}</p>
          )}
        </div>
        {items.length === 0 ? (
          <p className="text-sm text-muted-foreground">{labels.emptyMessage}</p>
        ) : onReorder ? (
          <DndContext
            sensors={sensors}
            collisionDetection={statusCollisionDetection}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onDragCancel={() => setActiveDragItem(null)}
          >
            <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
              {items.map((item) => (
                <DraggableMetadataRow
                  key={item.id}
                  item={item}
                  isEditing={editingId === item.id}
                  isBusy={isBusy}
                  dragAriaLabel={
                    labels.dragAriaLabel
                      ? labels.dragAriaLabel(item.value)
                      : item.value
                  }
                >
                  {renderRowInner(item)}
                </DraggableMetadataRow>
              ))}
            </div>
            {typeof document !== "undefined" &&
              createPortal(
                <DragOverlay
                  zIndex={60}
                  modifiers={[restrictToVerticalAxis]}
                  dropAnimation={null}
                >
                  {activeDragItem ? (
                    <div
                      data-testid="metadata-drag-overlay"
                      className="flex items-center gap-2 rounded-md border border-primary/40 bg-popover px-3 py-1.5 text-sm shadow-md"
                    >
                      <GripVertical
                        className="size-4 text-muted-foreground"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">
                        {activeDragItem.value}
                      </span>
                    </div>
                  ) : null}
                </DragOverlay>,
                document.body
              )}
          </DndContext>
        ) : (
          <div className="max-h-72 space-y-2 overflow-y-auto pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex items-center gap-2">
                {renderRowInner(item)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
