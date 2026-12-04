export type Rect = { left: number; top: number; right: number; bottom: number };
export type Point = { x: number; y: number };

export function overlaps(a: Rect, b: Rect) {
  return (
    a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
  );
}

export function inRect(point: Point, rect: Rect) {
  return (
    point.x >= rect.left &&
    point.x <= rect.right &&
    point.y >= rect.top &&
    point.y <= rect.bottom
  );
}

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(value, max));
}

export function freeRegions(viewport: Rect, obstacles: Rect[], minWidth = 0) {
  const { left, right, top, bottom } = viewport;
  let spaces = [{ left, right, top, bottom }];
  for (const obstacle of obstacles) {
    spaces = spaces.flatMap((space) => {
      if (!overlaps(space, obstacle)) return [space];
      return [
        { ...space, right: Math.min(space.right, obstacle.left) },
        { ...space, left: Math.max(space.left, obstacle.right) },
        { ...space, bottom: Math.min(space.bottom, obstacle.top) },
        { ...space, top: Math.max(space.top, obstacle.bottom) },
      ].filter(
        (region) =>
          region.right > region.left &&
          region.right - region.left >= minWidth &&
          region.bottom > region.top,
      );
    });
  }
  return spaces;
}

function area(box: Rect) {
  return Math.max(0, box.right - box.left) * Math.max(0, box.bottom - box.top);
}

export function focusWindow(root: HTMLElement) {
  const viewport = root.getBoundingClientRect();
  const blocked = [
    ...root.querySelectorAll("[data-scene-obstacle], .part-card"),
  ]
    .filter((element) => !element.closest("[inert]"))
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.height);
  return frameWindow(viewport, blocked);
}

export function frameWindow(viewport: Rect, blocked: Rect[]) {
  const width = viewport.right - viewport.left,
    height = viewport.bottom - viewport.top;
  const free =
    freeRegions(viewport, blocked).sort((a, b) => area(b) - area(a))[0] ??
    viewport;
  return {
    x: ((free.left + free.right) / 2 - viewport.left) / width,
    y: ((free.top + free.bottom) / 2 - viewport.top) / height,
    width: (free.right - free.left) / width,
    height: (free.bottom - free.top) / height,
  };
}

export function placePart(
  viewport: Rect,
  obstacles: Rect[],
  width: number,
  side: "left" | "right",
  alignTop: boolean,
) {
  const preferred = side === "left" ? viewport.left : viewport.right - width;
  let best: { box: Rect; score: number } | undefined;
  for (const space of freeRegions(viewport, obstacles, width)) {
    const left = clamp(preferred, space.left, space.right - width);
    const box = {
      left,
      right: left + width,
      top: space.top,
      bottom: space.bottom,
    };
    // Keep enough space for the editor before favoring its original corner.
    const roomForControls = Math.max(0, 200 - (space.bottom - space.top));
    const score =
      roomForControls * 1000 +
      Math.abs(left - preferred) * 4 +
      (alignTop ? box.top - viewport.top : viewport.bottom - box.bottom);
    if (!best || score < best.score) best = { box, score };
  }
  return best?.box;
}

export function nearestPoint(rect: Rect, point: Point): Point {
  return {
    x: clamp(point.x, rect.left, rect.right),
    y: clamp(point.y, rect.top, rect.bottom),
  };
}

export function segmentCrosses(from: Point, to: Point, rect: Rect) {
  // Clip the segment parameter to the ranges for each axis.
  let enter = 0,
    exit = 1;
  for (const [start, end, low, high] of [
    [from.x, to.x, rect.left, rect.right],
    [from.y, to.y, rect.top, rect.bottom],
  ] as const) {
    const delta = end - start;
    if (!delta) {
      if (start < low || start > high) return false;
      continue;
    }
    const a = (low - start) / delta,
      b = (high - start) / delta;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (enter > exit) return false;
  }
  return true;
}
