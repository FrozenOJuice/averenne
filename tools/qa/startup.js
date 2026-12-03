// Loaded only by the loopback QA server. Omit &trace for the timing control.
(() => {
  const query = new URLSearchParams(location.search);
  const traced = query.has("trace");
  const now = () => Math.round(performance.now());
  const events = [];
  const calls = new Map();
  let finished = false;
  const mark = (label, ms = now()) => events.push([ms, label]);
  mark("observer installed");
  document.addEventListener("DOMContentLoaded", () => mark("DOMContentLoaded"));
  document.addEventListener("visibilitychange", () =>
    mark(document.visibilityState),
  );
  const images = [];
  let driver;
  const stages = new Set();
  const once = (label) => {
    if (stages.has(label)) return;
    stages.add(label);
    mark(label);
  };
  if (traced) {
    const observer = new MutationObserver(() => {
      if (document.querySelector("#root > *")) once("application mounted");
      if (document.querySelector("canvas")) {
        once("scene canvas mounted");
        observer.disconnect();
      }
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
    const descriptor = Object.getOwnPropertyDescriptor(
      HTMLImageElement.prototype,
      "src",
    );
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...descriptor,
      set(url) {
        const start = now();
        this.addEventListener(
          "load",
          () => images.push([String(url).split("/").pop(), start, now()]),
          { once: true },
        );
        descriptor.set.call(this, url);
      },
    });
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      const start = now();
      const value = get.call(this, kind, ...args);
      mark(`getContext(${kind}), ${now() - start} ms`, start);
      if (kind === "webgl2" && value) {
        driver = {
          renderer: value.getParameter(value.RENDERER),
          version: value.getParameter(value.VERSION),
          parallelCompile: value
            .getSupportedExtensions()
            ?.includes("KHR_parallel_shader_compile"),
        };
      }
      return value;
    };
    const proto = WebGL2RenderingContext.prototype;
    const labels = new WeakMap();
    let program = "";
    for (const key of Object.getOwnPropertyNames(proto)) {
      const original = Object.getOwnPropertyDescriptor(proto, key)?.value;
      if (key === "constructor" || typeof original !== "function") continue;
      proto[key] = function (...args) {
        if (finished) return original.apply(this, args);
        if (key === "shaderSource") {
          const name =
            args[1].match(/#define SHADER_NAME (\S+)/)?.[1] || "shader";
          labels.set(args[0], name);
          if (name.startsWith("PMREM")) once("environment filter shader");
          if (name.startsWith("mat_")) once("vehicle material shader");
        }
        if (key === "attachShader") labels.set(args[0], labels.get(args[1]));
        if (key === "useProgram") program = labels.get(args[0]) || "";
        const start = performance.now();
        const result = original.apply(this, args);
        const ms = performance.now() - start;
        const stat = calls.get(key) || [0, 0, 0];
        stat[0]++;
        stat[1] += ms;
        stat[2] = Math.max(stat[2], ms);
        calls.set(key, stat);
        if (ms >= 50 && events.length < 150)
          mark(
            `${key} ${labels.get(args[0]) || program} ${Math.round(ms)} ms`,
            Math.round(start),
          );
        return result;
      };
    }
  }
  let previous = now();
  async function sample() {
    const time = now();
    if (time - previous > 200 && events.length < 160)
      mark(`RAF gap ${time - previous} ms`, time);
    previous = time;
    const reading = window.vehicleReading?.();
    if (!reading?.firstFrameMs && time < 150000) {
      requestAnimationFrame(sample);
      return;
    }
    finished = true;
    const resources = performance
      .getEntriesByType("resource")
      .map((entry) => [
        new URL(entry.name).pathname.split("/").pop(),
        Math.round(entry.startTime),
        Math.round(entry.responseEnd),
        entry.transferSize,
      ]);
    const report = {
      ok: Boolean(reading?.firstFrameMs),
      traced,
      agent: navigator.userAgent,
      visible: document.visibilityState,
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      firstFrameMs: reading?.firstFrameMs,
      sampleMs: time,
      glbMs: reading?.downloadMs,
      decodeMs: reading?.decodeMs,
      triangles: reading?.triangles,
      draws: reading?.draws,
      tier: reading?.tier,
      programs: reading?.programs,
      driver,
      events,
      images,
      resources,
      glCalls: Object.fromEntries(
        [...calls]
          .sort((a, b) => b[1][1] - a[1][1])
          .slice(0, 30)
          .map(([key, values]) => [key, values.map(Math.round)]),
      ),
    };
    await fetch(
      `/__qa/result?client=${encodeURIComponent(query.get("startup"))}`,
      { method: "POST", body: JSON.stringify(report) },
    );
  }
  requestAnimationFrame(sample);
})();
