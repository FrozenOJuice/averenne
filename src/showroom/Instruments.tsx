import "./instruments.css";
import {
  useLayoutEffect,
  useEffect,
  useState,
  useId,
  useRef,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type CSSProperties,
  type MouseEvent,
} from "react";
import { createPortal } from "react-dom";
import { Icon } from "./Icon";

function dismissChoiceSheet(sheet: HTMLDialogElement | null) {
  if (!sheet?.open || sheet.dataset.closing !== undefined) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    sheet.close();
    return;
  }
  const current = getComputedStyle(sheet);
  sheet.dataset.closing = "";
  sheet.animate(
    [
      { opacity: current.opacity, transform: current.transform },
      { opacity: 0, transform: "translateY(6px)" },
    ],
    { duration: 145, easing: "ease-in", fill: "forwards" },
  ).onfinish = () => sheet.close();
}

function sheetBackdrop(event: MouseEvent<HTMLDialogElement>) {
  if (event.target !== event.currentTarget) return false;
  const bounds = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < bounds.left ||
    event.clientX > bounds.right ||
    event.clientY < bounds.top ||
    event.clientY > bounds.bottom
  );
}

/** Keep the platform select's value, accessible name and type-ahead behavior. */
export function Selector({
  caption,
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement> & { caption: string }) {
  const select = useRef<HTMLSelectElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  const [options, setOptions] = useState<
    { value: string; text: string; disabled: boolean }[] | null
  >(null);
  const dismiss = () => dismissChoiceSheet(dialog.current);
  function choose(value: string) {
    const control = select.current;
    if (!control || dialog.current?.dataset.closing !== undefined) return;
    dismiss();
    control.value = value;
    control.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function open() {
    if (select.current)
      setOptions(
        Array.from(select.current.options, ({ value, text, disabled }) => ({
          value,
          text,
          disabled,
        })),
      );
  }
  useLayoutEffect(() => {
    const control = select.current,
      sheet = dialog.current;
    if (!options || !control || !sheet) return;
    const instrument = control.closest(
      ".instrument-drawer, .discovery, .control-group",
    );
    const bounds = (instrument ?? control).getBoundingClientRect();
    const width = Math.min(Math.max(bounds.width, 280), window.innerWidth - 24);
    sheet.style.width = `${width}px`;
    sheet.style.left =
      Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12)) +
      "px";
    if (!sheet.open) sheet.showModal();
    const bottomDocked = bounds.bottom >= window.innerHeight - 48;
    const top = bottomDocked ? bounds.bottom - sheet.offsetHeight : bounds.top;
    sheet.style.top = `${Math.max(
      12,
      Math.min(top, window.innerHeight - sheet.offsetHeight - 12),
    )}px`;
    sheet
      .querySelector<HTMLButtonElement>('[aria-pressed="true"]:enabled')
      ?.focus({ preventScroll: true });
    const closeOnResize = () => sheet.close();
    window.addEventListener("resize", closeOnResize);
    return () => window.removeEventListener("resize", closeOnResize);
  }, [options]);
  return (
    <span className="precision-select">
      <select
        aria-label={caption}
        {...props}
        ref={select}
        aria-haspopup="dialog"
        aria-expanded={options !== null}
        onPointerDown={(event) => {
          if (event.button === 0) {
            event.preventDefault();
            open();
          }
        }}
        onKeyDown={(event) => {
          if (
            [" ", "Enter", "ArrowDown", "ArrowUp", "F4"].includes(event.key)
          ) {
            event.preventDefault();
            open();
          }
        }}
      >
        {children}
      </select>
      <Icon name="Down" />
      {options &&
        createPortal(
          <dialog
            ref={dialog}
            className="selection-sheet"
            aria-labelledby={heading}
            onCancel={(event) => {
              event.preventDefault();
              dismiss();
            }}
            onKeyDown={(event) => {
              if (event.key === "Escape") event.stopPropagation();
              const direction = ["ArrowDown", "ArrowUp", "Home", "End"].indexOf(
                event.key,
              );
              if (direction < 0) return;
              event.preventDefault();
              const rows = [
                ...event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  ".selection-items button:enabled",
                ),
              ];
              const current = rows.indexOf(
                document.activeElement as HTMLButtonElement,
              );
              const next =
                direction === 2
                  ? 0
                  : direction === 3
                    ? rows.length - 1
                    : (current + (direction === 0 ? 1 : -1) + rows.length) %
                      rows.length;
              rows[next]?.focus();
            }}
            onClose={() => {
              setOptions(null);
              select.current?.focus({ preventScroll: true });
            }}
            onClick={(event) => {
              event.stopPropagation();
              if (sheetBackdrop(event)) dismiss();
            }}
          >
            <header>
              <h2 id={heading}>Choose {caption.toLowerCase()}</h2>
              <button
                type="button"
                aria-label="Close choices"
                onClick={dismiss}
              >
                <Icon name="Close" />
              </button>
            </header>
            <div className="selection-items">
              {options.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  disabled={option.disabled}
                  aria-pressed={String(option.value) === String(props.value)}
                  onClick={() => choose(String(option.value))}
                >
                  {option.text}
                  <Icon
                    name={
                      String(option.value) === String(props.value)
                        ? "Check"
                        : "Forward"
                    }
                  />
                </button>
              ))}
            </div>
          </dialog>,
          document.body,
        )}
    </span>
  );
}

export function Range(props: InputHTMLAttributes<HTMLInputElement>) {
  const low = Number(props.min ?? 0),
    high = Number(props.max ?? 100);
  const fill = Math.min(
    100,
    Math.max(0, (100 * (Number(props.value ?? low) - low)) / (high - low || 1)),
  );
  return (
    <input
      {...props}
      type="range"
      style={{ ...props.style, "--fill": `${fill}%` } as CSSProperties}
    />
  );
}

export function ControlHint() {
  const [hint, setHint] = useState<{
    text: string;
    x: number;
    y: number;
  } | null>(null);
  useEffect(() => {
    let timer: number | undefined,
      target: HTMLElement | null = null;
    const clear = () => {
      window.clearTimeout(timer);
      target = null;
      setHint(null);
    };
    const show = (event: Event) => {
      const item =
        event.target instanceof Element
          ? event.target.closest<HTMLElement>(".exhibition [data-hint]")
          : null;
      if (item === target) return;
      clear();
      if (!item?.dataset.hint || item.matches(":disabled")) return;
      target = item;
      timer = window.setTimeout(() => {
        if (!item.isConnected) return;
        const b = item.getBoundingClientRect();
        setHint({
          text: item.dataset.hint ?? "",
          x: Math.max(86, Math.min(innerWidth - 86, b.left + b.width / 2)),
          y: b.top > 42 ? b.top - 35 : b.bottom + 5,
        });
      }, 420);
    };
    const leave = (event: MouseEvent | FocusEvent) => {
      if (
        target &&
        !(
          event.relatedTarget instanceof Node &&
          target.contains(event.relatedTarget)
        )
      )
        clear();
    };
    const pointer = (event: PointerEvent) => {
      if (event.pointerType === "mouse") show(event);
    };
    document.addEventListener("pointerover", pointer);
    document.addEventListener("pointerout", leave);
    document.addEventListener("focusin", show);
    document.addEventListener("focusout", leave);
    document.addEventListener("pointerdown", clear, true);
    document.addEventListener("keydown", clear, true);
    document.addEventListener("scroll", clear, true);
    window.addEventListener("resize", clear);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerover", pointer);
      document.removeEventListener("pointerout", leave);
      document.removeEventListener("focusin", show);
      document.removeEventListener("focusout", leave);
      document.removeEventListener("pointerdown", clear, true);
      document.removeEventListener("keydown", clear, true);
      document.removeEventListener("scroll", clear, true);
      window.removeEventListener("resize", clear);
    };
  }, []);
  return (
    hint && (
      <span
        aria-hidden="true"
        className="control-hint"
        style={{ left: hint.x, top: hint.y }}
      >
        {hint.text}
      </span>
    )
  );
}
