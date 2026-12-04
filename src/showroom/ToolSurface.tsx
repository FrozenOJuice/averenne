import { useLayoutEffect, useRef, useState, type ReactNode } from "react";

export function ToolSurface({
  name,
  active,
  concealed = false,
  reduced,
  onPresence,
  children,
}: {
  name: string;
  active: boolean;
  concealed?: boolean;
  reduced: boolean;
  onPresence?: (mounted: boolean) => void;
  children: ReactNode;
}) {
  const [retained, retain] = useState(active);
  const contents = useRef(children);
  useLayoutEffect(() => {
    if (active) contents.current = children;
  }, [active, children]);
  if (active && !retained) retain(true);
  if (!active && reduced && retained) retain(false);
  const mounted = active || (retained && !reduced);
  useLayoutEffect(() => {
    onPresence?.(mounted);
    return () => onPresence?.(false);
  }, [mounted, onPresence]);
  if (!mounted) return null;

  return (
    <div
      className={`tool-surface ${name}-surface`}
      hidden={concealed && reduced}
      inert={!active || concealed}
      aria-hidden={!active || concealed || undefined}
      tabIndex={-1}
      onAnimationEnd={(event) => {
        if (!active && event.animationName === "tool-exit") retain(false);
      }}
    >
      {active ? children : contents.current}
    </div>
  );
}
