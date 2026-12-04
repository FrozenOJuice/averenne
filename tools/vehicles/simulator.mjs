import { sampleOrbit } from "./orbit.mjs";
const frame = document.querySelector("iframe"),
  out = document.querySelector("output");
const showroom = new URLSearchParams(location.search).has("showroom");
frame.src = showroom ? "/?classic&measure" : "/study?measure&plate";
try {
  const win = frame.contentWindow,
    start = performance.now();
  while (!win.vehicleReading?.().frames) {
    if (performance.now() - start > 20000)
      throw new Error(win.document.body.textContent);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (showroom) {
    const view = win.document;
    view.querySelector(".reveal-state button")?.click();
    while (view.querySelector(".present")?.disabled)
      await new Promise((resolve) => setTimeout(resolve, 100));
    view.querySelector(".present")?.click();
  }
  const cold = win.vehicleReading(),
    width = win.innerWidth,
    height = win.innerHeight;
  const r = await sampleOrbit(true, win);
  out.textContent = [
    "Safari · iOS Simulator",
    `${width} × ${height} CSS px · ${r.end.tier}`,
    `First draw ${cold.firstFrameMs.toFixed(0)} ms`,
    `Model fetch / decode ${cold.downloadMs.toFixed(0)} / ${cold.decodeMs.toFixed(0)} ms`,
    `${r.intervals} intervals · ${r.fps.toFixed(1)} FPS`,
    `p50 / p95 / p99 · ${[r.p50, r.p95, r.p99].map((n) => n.toFixed(1)).join(" / ")} ms`,
    `${r.end.triangles} triangles · ${r.end.draws} draws`,
    `Measured DPR ${r.dpr.join(", ")}`,
  ].join("\n");
} catch (e) {
  out.textContent = `Measurement failed\n${e.message}`;
}
frame.style.height = "32dvh";
