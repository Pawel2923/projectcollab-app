import * as React from "react"
import { Loader2Icon } from "lucide-react"
import { Button } from "./button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog"
import { Label } from "./label"

const PREVIEW_SIZE_PX = 256
const EXPORT_SIZE_PX = 320

export interface SquareImageCropDialogProps {
  readonly file: File | null
  readonly open: boolean
  readonly isSubmitting?: boolean
  readonly onOpenChange: (open: boolean) => void
  readonly onConfirm: (croppedBlob: Blob, fileName: string) => void
  readonly title: string
  readonly description: string
  readonly zoomLabel: string
  readonly cancelLabel: string
  readonly confirmLabel: string
  readonly invalidImageLabel: string
  readonly exportFileName: string
  readonly zoomInputId?: string
}

function clampOffset(
  offset: number,
  scaledDimension: number,
  viewportSize: number
): number {
  const maxOffset = Math.max(0, (scaledDimension - viewportSize) / 2)
  return Math.min(maxOffset, Math.max(-maxOffset, offset))
}

export function SquareImageCropDialog({
  file,
  open,
  isSubmitting = false,
  onOpenChange,
  onConfirm,
  title,
  description,
  zoomLabel,
  cancelLabel,
  confirmLabel,
  invalidImageLabel,
  exportFileName,
  zoomInputId = "square-image-crop-zoom",
}: SquareImageCropDialogProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)
  const imageRef = React.useRef<HTMLImageElement | null>(null)
  const dragStartRef = React.useRef<{
    x: number
    y: number
    offsetX: number
    offsetY: number
  } | null>(null)

  const [loadedState, setLoadedState] = React.useState<{
    file: File
    status: "ready" | "error"
  } | null>(null)
  const [zoom, setZoom] = React.useState(1)
  const [offset, setOffset] = React.useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  })
  const [prevFile, setPrevFile] = React.useState<File | null>(null)

  if (file !== prevFile) {
    setPrevFile(file)
    setZoom(1)
    setOffset({ x: 0, y: 0 })
  }

  const imageReady =
    open &&
    file !== null &&
    loadedState?.file === file &&
    loadedState.status === "ready"
  const loadError =
    open &&
    file !== null &&
    loadedState?.file === file &&
    loadedState.status === "error"

  React.useEffect(() => {
    if (!file || !open) {
      imageRef.current = null
      return
    }

    let cancelled = false
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      if (cancelled) return
      imageRef.current = img
      setLoadedState({ file, status: "ready" })
    }
    img.onerror = () => {
      if (cancelled) return
      imageRef.current = null
      setLoadedState({ file, status: "error" })
    }
    img.src = url

    return () => {
      cancelled = true
      URL.revokeObjectURL(url)
    }
  }, [file, open])

  const drawToCanvas = React.useCallback(
    (
      canvas: HTMLCanvasElement,
      img: HTMLImageElement,
      targetSize: number,
      currentZoom: number,
      currentOffset: { x: number; y: number }
    ) => {
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const baseScale = Math.max(
        targetSize / img.naturalWidth,
        targetSize / img.naturalHeight
      )
      const scale = baseScale * currentZoom
      const drawWidth = img.naturalWidth * scale
      const drawHeight = img.naturalHeight * scale
      const ratio = targetSize / PREVIEW_SIZE_PX
      const clampedX = clampOffset(
        currentOffset.x * ratio,
        drawWidth,
        targetSize
      )
      const clampedY = clampOffset(
        currentOffset.y * ratio,
        drawHeight,
        targetSize
      )

      ctx.clearRect(0, 0, targetSize, targetSize)
      ctx.drawImage(
        img,
        (targetSize - drawWidth) / 2 + clampedX,
        (targetSize - drawHeight) / 2 + clampedY,
        drawWidth,
        drawHeight
      )
    },
    []
  )

  React.useEffect(() => {
    const canvas = canvasRef.current
    const img = imageRef.current
    if (!canvas || !img || !imageReady) return
    drawToCanvas(canvas, img, PREVIEW_SIZE_PX, zoom, offset)
  }, [drawToCanvas, imageReady, offset, zoom])

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imageReady || isSubmitting) return
    event.currentTarget.setPointerCapture(event.pointerId)
    dragStartRef.current = {
      x: event.clientX,
      y: event.clientY,
      offsetX: offset.x,
      offsetY: offset.y,
    }
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const start = dragStartRef.current
    const img = imageRef.current
    if (!start || !img) return

    const baseScale = Math.max(
      PREVIEW_SIZE_PX / img.naturalWidth,
      PREVIEW_SIZE_PX / img.naturalHeight
    )
    const scale = baseScale * zoom
    const drawWidth = img.naturalWidth * scale
    const drawHeight = img.naturalHeight * scale

    setOffset({
      x: clampOffset(
        start.offsetX + (event.clientX - start.x),
        drawWidth,
        PREVIEW_SIZE_PX
      ),
      y: clampOffset(
        start.offsetY + (event.clientY - start.y),
        drawHeight,
        PREVIEW_SIZE_PX
      ),
    })
  }

  const handlePointerUp = () => {
    dragStartRef.current = null
  }

  const handleZoomChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextZoom = Number.parseFloat(event.target.value)
    const img = imageRef.current
    setZoom(nextZoom)
    if (img) {
      const baseScale = Math.max(
        PREVIEW_SIZE_PX / img.naturalWidth,
        PREVIEW_SIZE_PX / img.naturalHeight
      )
      const scale = baseScale * nextZoom
      setOffset((prev) => ({
        x: clampOffset(prev.x, img.naturalWidth * scale, PREVIEW_SIZE_PX),
        y: clampOffset(prev.y, img.naturalHeight * scale, PREVIEW_SIZE_PX),
      }))
    }
  }

  const handleConfirm = () => {
    const img = imageRef.current
    if (!img || !file) return

    const exportCanvas = document.createElement("canvas")
    exportCanvas.width = EXPORT_SIZE_PX
    exportCanvas.height = EXPORT_SIZE_PX
    drawToCanvas(exportCanvas, img, EXPORT_SIZE_PX, zoom, offset)

    exportCanvas.toBlob(
      (blob) => {
        if (blob) {
          onConfirm(blob, exportFileName)
        }
      },
      "image/webp",
      0.9
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 py-2">
          {loadError || !file ? (
            <div className="flex size-64 items-center justify-center rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-center text-sm text-destructive">
              {invalidImageLabel}
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              width={PREVIEW_SIZE_PX}
              height={PREVIEW_SIZE_PX}
              className="size-64 cursor-grab touch-none rounded-xl border border-border bg-muted active:cursor-grabbing"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
            />
          )}

          <div className="grid w-64 gap-1.5">
            <Label htmlFor={zoomInputId}>{zoomLabel}</Label>
            <input
              id={zoomInputId}
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              disabled={!imageReady || isSubmitting}
              onChange={handleZoomChange}
              className="w-full accent-primary"
            />
          </div>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={isSubmitting}
            onClick={() => onOpenChange(false)}
          >
            {cancelLabel}
          </Button>
          <Button
            type="button"
            disabled={!imageReady || loadError || isSubmitting}
            onClick={handleConfirm}
          >
            {isSubmitting && <Loader2Icon className="size-4 animate-spin" />}
            <span>{confirmLabel}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
