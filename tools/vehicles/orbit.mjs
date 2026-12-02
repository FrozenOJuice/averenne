export async function sampleOrbit(mobile, win = window) {
  const canvas = win.document.querySelector("canvas"),
    type = mobile ? "touch" : "mouse";
  const send = (event, x) =>
    canvas.dispatchEvent(
      new win.PointerEvent(event, {
        pointerType: type,
        pointerId: 1,
        clientX: x,
        clientY: 120,
        button: 0,
        buttons: event === "pointerup" ? 0 : 1,
        bubbles: true,
      }),
    );
  // Only count intervals between frames that Three actually drew. Five seconds of
  // warm-up precede a 30 second orbit, including one full turn every 12 seconds.
  let previous = 0,
    prevFrame = 0,
    lastX = 100,
    peakDraws = 0,
    peakTriangles = 0;
  const samples = [],
    dprs = new Set();
  send("pointerdown", lastX);
  const start = win.performance.now();
  await new Promise((resolve) => {
    function step(t) {
      const elapsed = t - start,
        reading = win.vehicleReading();
      if (elapsed >= 5000 && prevFrame !== reading.frames) {
        if (previous) samples.push(t - previous);
        previous = t;
        dprs.add(reading.dpr);
        peakDraws = Math.max(peakDraws, reading.draws);
        peakTriangles = Math.max(peakTriangles, reading.triangles);
      }
      lastX = 100 + (elapsed * canvas.clientHeight) / 12000;
      send("pointermove", lastX);
      prevFrame = reading.frames;
      if (elapsed < 35000) win.requestAnimationFrame(step);
      else resolve();
    }
    win.requestAnimationFrame(step);
  });
  send("pointerup", lastX);
  if (samples.length < 20)
    throw new Error("Orbit did not produce measurable renders");
  samples.sort((a, b) => a - b);
  const percentile = (p) => samples[Math.ceil(samples.length * p) - 1];
  return {
    intervals: samples.length,
    peakDraws,
    peakTriangles,
    fps: (samples.length * 1000) / samples.reduce((a, b) => a + b),
    p50: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: Math.max(...samples),
    dpr: [...dprs],
    end: win.vehicleReading(),
  };
}
