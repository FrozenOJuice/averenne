import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Icon } from "../showroom/Icon";
import { Range } from "../showroom/Instruments";

export const reviewZoom = 1.6;

export function downloadPhoto(url: string, filename: string) {
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
}

export function PhotoReview({
  blob,
  edge,
  zoom,
  filename,
  close,
}: {
  blob: Blob;
  edge: number;
  zoom: number;
  filename: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ id: number; x: number; y: number } | null>(null);
  const [crop, setCrop] = useState({ x: 0.5, y: 0.5, zoom });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const title = useId();

  useLayoutEffect(() => {
    const sheet = dialog.current;
    const photo = image.current;
    if (!sheet || !photo) return;
    const url = URL.createObjectURL(blob);
    let current = true;
    photo.src = url;
    void photo.decode().then(
      () => {
        if (!current) return;
        sheet.style.setProperty(
          "--photo-aspect",
          String(photo.naturalWidth / photo.naturalHeight),
        );
        if (!sheet.open) sheet.showModal();
      },
      () => {
        if (!current) return;
        setError("The photograph could not be opened.");
        if (!sheet.open) sheet.showModal();
      },
    );
    return () => {
      current = false;
      URL.revokeObjectURL(url);
    };
  }, [blob]);

  function adjust(x: number, y: number, magnification?: number) {
    setCrop((old) => {
      const nextZoom = magnification ?? old.zoom;
      const margin = 0.5 / nextZoom;
      const center = (value: number) =>
        Math.max(margin, Math.min(1 - margin, value));
      return { x: center(old.x + x), y: center(old.y + y), zoom: nextZoom };
    });
  }
  async function save() {
    const photo = image.current;
    if (saving || !photo?.naturalWidth) return;
    setSaving(true);
    setError("");
    const out = document.createElement("canvas");
    const width = photo.naturalWidth / crop.zoom;
    const height = photo.naturalHeight / crop.zoom;
    const scale = edge / Math.max(width, height);
    out.width = Math.max(1, Math.round(width * scale));
    out.height = Math.max(1, Math.round(height * scale));
    try {
      const ctx = out.getContext("2d");
      if (!ctx) throw Error("Image export unavailable.");
      ctx.drawImage(
        photo,
        crop.x * photo.naturalWidth - width / 2,
        crop.y * photo.naturalHeight - height / 2,
        width,
        height,
        0,
        0,
        out.width,
        out.height,
      );
      const jpeg = await new Promise<Blob>((resolve, reject) => {
        out.toBlob(
          (result) => {
            if (result) resolve(result);
            else reject(Error("Image encoding failed."));
          },
          "image/jpeg",
          0.96,
        );
      });
      if (!dialog.current?.open) return;
      const url = URL.createObjectURL(jpeg);
      downloadPhoto(url, filename);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("Download failed. Try again.");
    } finally {
      out.width = 0;
      out.height = 0;
      setSaving(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="capture-review"
      aria-labelledby={title}
      onKeyDown={(event) => {
        if (event.key === "Escape") event.stopPropagation();
      }}
      onClose={close}
    >
      <header className="instrument-head">
        <h2 id={title}>Photograph</h2>
        <span className="crop-instruction" aria-hidden="true">
          Drag to reposition
        </span>
        <button
          type="button"
          className="icon-control"
          aria-label="Close photograph"
          onClick={() => dialog.current?.close()}
        >
          <Icon name="Close" />
        </button>
      </header>
      <fieldset
        className="photo-crop"
        aria-label="Photo crop. Drag or use the arrow keys to reposition the image."
        // biome-ignore lint/a11y/noNoninteractiveTabindex: The crop surface uses arrow keys to reposition the photograph.
        tabIndex={0}
        style={
          {
            "--crop-scale": crop.zoom,
            "--crop-left": `${50 - crop.x * crop.zoom * 100}%`,
            "--crop-top": `${50 - crop.y * crop.zoom * 100}%`,
          } as CSSProperties
        }
        onKeyDown={(event) => {
          const step = 0.04 / crop.zoom;
          const moves: Record<string, [number, number]> = {
            ArrowLeft: [step, 0],
            ArrowRight: [-step, 0],
            ArrowUp: [0, step],
            ArrowDown: [0, -step],
          };
          const move = moves[event.key];
          if (!move) return;
          event.preventDefault();
          adjust(...move);
        }}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
          };
        }}
        onPointerMove={(event) => {
          const previous = drag.current;
          if (previous?.id !== event.pointerId) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          adjust(
            (previous.x - event.clientX) / (bounds.width * crop.zoom),
            (previous.y - event.clientY) / (bounds.height * crop.zoom),
          );
          previous.x = event.clientX;
          previous.y = event.clientY;
        }}
        onLostPointerCapture={() => {
          drag.current = null;
        }}
      >
        <img ref={image} alt="Captured vehicle photograph" draggable={false} />
      </fieldset>
      <footer>
        <label className="parameter">
          Crop zoom
          <output aria-hidden="true">{crop.zoom.toFixed(2)}×</output>
          <Range
            aria-label="Crop zoom"
            min={1}
            max={3}
            step={0.05}
            value={crop.zoom}
            onChange={(event) =>
              adjust(0, 0, event.currentTarget.valueAsNumber)
            }
          />
        </label>
        <div className="crop-actions">
          <button
            type="button"
            className="text-control"
            onClick={() => setCrop({ x: 0.5, y: 0.5, zoom })}
          >
            Reset crop
          </button>
          <button
            type="button"
            className="text-control"
            aria-disabled={saving}
            onClick={save}
          >
            {saving ? "Preparing JPEG" : "Download JPEG"}
          </button>
        </div>
        {error && <small role="status">{error}</small>}
      </footer>
    </dialog>
  );
}
