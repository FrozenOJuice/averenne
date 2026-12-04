import {
  useId,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from "react";

type Hsv = { hue: number; saturation: number; brightness: number };
const clamp = (number: number, min: number, max: number) =>
  Math.max(min, Math.min(number, max));

function normalizeHex(input: string) {
  const hex = input.trim().toLowerCase().replace(/^#/, "");
  if (/^[\da-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[\da-f]{3}$/.test(hex))
    return `#${[...hex].map((digit) => digit.repeat(2)).join("")}`;
  return null;
}

function fromHex(hex: string, fallbackHue = 0): Hsv {
  const rgb = Number.parseInt(hex.slice(1), 16);
  const red = rgb >> 16;
  const green = (rgb >> 8) & 255;
  const blue = rgb & 255;
  const max = Math.max(red, green, blue);
  const delta = max - Math.min(red, green, blue);
  let hue = fallbackHue;
  if (delta) {
    const sector =
      max === red
        ? (green - blue) / delta
        : max === green
          ? 2 + (blue - red) / delta
          : 4 + (red - green) / delta;
    hue = (sector * 60 + 360) % 360;
  }
  return { hue, saturation: max ? delta / max : 0, brightness: max / 255 };
}

function toHex({ hue, saturation, brightness }: Hsv) {
  const sector = (hue % 360) / 60;
  const chroma = brightness * saturation;
  const middle = chroma * (1 - Math.abs((sector % 2) - 1));
  const channels = [
    [chroma, middle, 0],
    [middle, chroma, 0],
    [0, chroma, middle],
    [0, middle, chroma],
    [middle, 0, chroma],
    [chroma, 0, middle],
  ][Math.floor(sector)] ?? [chroma, 0, 0];
  return `#${channels
    .map((channel) =>
      Math.round((channel + brightness - chroma) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function ColourPicker({
  caption,
  value,
  onChange,
  children,
  className,
  label,
  hint,
}: {
  caption: string;
  value: string;
  onChange: (color: string) => void;
  children: ReactNode;
  className: string;
  label?: string;
  hint?: string | undefined;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const [draft, setDraft] = useState(() => {
    const hex = normalizeHex(value) ?? "#000000";
    return { ...fromHex(hex), hex };
  });
  const [open, setOpen] = useState(false);
  const dismiss = useCallback(() => {
    popup.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    const picker = popup.current;
    const control = trigger.current;
    if (!open || !picker || !control) return;
    const panel = control.closest(".config-panel, .study aside");
    const masthead = control
      .closest(".exhibition")
      ?.querySelector(".exhibition-header");
    const viewport = window.visualViewport;
    const reposition = () => {
      const margin = 8;
      const left = (viewport?.offsetLeft ?? 0) + margin;
      const viewportTop = viewport?.offsetTop ?? 0;
      const top =
        Math.max(viewportTop, masthead?.getBoundingClientRect().bottom ?? 0) +
        margin;
      const width = (viewport?.width ?? innerWidth) - 2 * margin;
      const height =
        viewportTop + (viewport?.height ?? innerHeight) - top - margin;
      const anchor = control.getBoundingClientRect();
      const owner = panel?.getBoundingClientRect() ?? anchor;
      picker.style.maxWidth = `${width}px`;
      picker.style.maxHeight = `${height}px`;
      const w = picker.offsetWidth;
      const h = picker.offsetHeight;
      const above = anchor.top - top - margin;
      const below = top + height - anchor.bottom - margin;
      const fitsAbove = above >= h;
      const fitsBelow = below >= h;
      let x = anchor.left + (anchor.width - w) / 2;
      let y = anchor.top - h - margin;
      if (!fitsAbove && !fitsBelow) {
        const leftSpace = anchor.left - left - margin;
        const rightSpace = left + width - anchor.right - margin;
        if (Math.max(leftSpace, rightSpace) >= w) {
          x =
            rightSpace >= leftSpace
              ? anchor.right + margin
              : anchor.left - w - margin;
          y = anchor.top + (anchor.height - h) / 2;
        } else if (below > above) y = anchor.bottom + margin;
      } else if (
        fitsBelow &&
        (!fitsAbove || owner.bottom - anchor.bottom < anchor.top - owner.top)
      ) {
        y = anchor.bottom + margin;
      }
      picker.style.left = `${clamp(x, left, left + width - w)}px`;
      picker.style.top = `${clamp(y, top, top + height - h)}px`;
      picker.dataset.positioned = "";
    };
    reposition();
    picker.querySelector("input")?.focus({ preventScroll: true });
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || !picker.matches(":popover-open")) return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    };
    document.addEventListener("keydown", closeOnEscape, true);
    window.addEventListener("scroll", reposition, true);
    window.addEventListener("resize", reposition);
    viewport?.addEventListener("resize", reposition);
    viewport?.addEventListener("scroll", reposition);
    return () => {
      document.removeEventListener("keydown", closeOnEscape, true);
      window.removeEventListener("scroll", reposition, true);
      window.removeEventListener("resize", reposition);
      viewport?.removeEventListener("resize", reposition);
      viewport?.removeEventListener("scroll", reposition);
    };
  }, [dismiss, open]);

  function sample(event: PointerEvent<HTMLDivElement>, color: Hsv) {
    const bounds = event.currentTarget.getBoundingClientRect();
    const next = {
      hue: color.hue,
      saturation: clamp((event.clientX - bounds.left) / bounds.width, 0, 1),
      brightness: 1 - clamp((event.clientY - bounds.top) / bounds.height, 0, 1),
    };
    setDraft({ ...next, hex: toHex(next) });
  }

  const hex = normalizeHex(draft.hex);
  return (
    <>
      <button
        type="button"
        ref={trigger}
        className={className}
        aria-label={label}
        aria-haspopup="dialog"
        popoverTarget={id}
        data-hint={hint}
        onClick={() => {
          if (!popup.current?.matches(":popover-open")) {
            const hex = normalizeHex(value) ?? "#000000";
            setDraft({ ...fromHex(hex), hex });
          }
        }}
      >
        {children}
      </button>
      <div
        id={id}
        ref={popup}
        popover="auto"
        role="dialog"
        aria-label={caption}
        className="colour-popup"
        onBeforeToggle={(event) => {
          if (event.newState === "open")
            delete event.currentTarget.dataset.positioned;
        }}
        onToggle={(event) => setOpen(event.newState === "open")}
        onFocus={(event) => event.stopPropagation()}
      >
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!hex) return;
            onChange(hex);
            dismiss();
          }}
        >
          <div
            className="colour-plane"
            aria-hidden="true"
            style={
              {
                "--hue": `${draft.hue}deg`,
                "--saturation": `${draft.saturation * 100}%`,
                "--brightness": `${(1 - draft.brightness) * 100}%`,
              } as CSSProperties
            }
            onPointerDown={(event) => {
              if (!event.isPrimary || event.button !== 0) return;
              event.currentTarget.setPointerCapture(event.pointerId);
              sample(event, draft);
            }}
            onPointerMove={(event) => {
              if (event.currentTarget.hasPointerCapture(event.pointerId))
                sample(event, draft);
            }}
          >
            <span />
          </div>
          <label className="hue-control">
            <span>Hue</span>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={Math.round(draft.hue)}
              aria-valuetext={`${Math.round(draft.hue)} degrees`}
              style={{ "--hue": `${draft.hue}deg` } as CSSProperties}
              onChange={(event) => {
                const next = { ...draft, hue: event.target.valueAsNumber };
                setDraft({ ...next, hex: toHex(next) });
              }}
            />
          </label>
          <div className="colour-footer">
            <span
              className="colour-preview"
              aria-hidden="true"
              style={{ backgroundColor: hex || toHex(draft) }}
            />
            <label className="hex-control">
              <span>Hex</span>
              <input
                type="text"
                value={draft.hex}
                aria-invalid={!hex || undefined}
                autoCapitalize="off"
                autoComplete="off"
                spellCheck={false}
                onChange={(event) => {
                  const hex = event.target.value;
                  const valid = normalizeHex(hex);
                  setDraft({
                    ...(valid ? fromHex(valid, draft.hue) : draft),
                    hex,
                  });
                }}
              />
            </label>
            <button className="apply-colour" type="submit" disabled={!hex}>
              Apply
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
