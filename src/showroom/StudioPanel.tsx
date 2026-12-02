import { useEffect, useId, useRef, useState, type ReactNode } from "react";

interface Props {
  label: string;
  title: string;
  collapsedTitle?: string;
  className?: string;
  viewsOpen: boolean;
  closeViews: () => void;
  children: ReactNode;
  footer: ReactNode;
}

export function StudioPanel({
  label,
  title,
  collapsedTitle,
  className = "",
  viewsOpen,
  closeViews,
  children,
  footer,
}: Props) {
  const [expanded, expand] = useState(true);
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLElement>(null);
  const open = expanded && !viewsOpen;
  useEffect(() => {
    const region = panel.current;
    if (!region || !open) return;
    function dismiss(event: KeyboardEvent) {
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        !toggle.current?.offsetParent
      )
        return;
      expand(false);
      toggle.current.focus();
    }
    region.addEventListener("keydown", dismiss);
    return () => region.removeEventListener("keydown", dismiss);
  }, [open]);
  return (
    <aside
      ref={panel}
      className={`config-panel ${className}${expanded ? " expanded" : ""}`}
      aria-label={label}
    >
      <header className="panel-head">
        <h2>{!open && collapsedTitle ? collapsedTitle : title}</h2>
        <button
          type="button"
          className="panel-toggle"
          ref={toggle}
          aria-expanded={open}
          aria-controls={id}
          onClick={() => {
            closeViews();
            expand(!open);
          }}
        >
          {open ? "Collapse" : "Expand"}
        </button>
      </header>
      <div id={id} className="panel-content">
        {children}
      </div>
      {footer}
    </aside>
  );
}
