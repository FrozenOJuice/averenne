// Runs against the actual static application in a same-origin frame. The audit
// server exposes this file separately from the release artifact.
const frame = document.querySelector("iframe"),
  output = document.querySelector("output");
const result = { agent: navigator.userAgent, checks: [] };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn) {
  const end = Date.now() + 90000;
  while (Date.now() < end) {
    const value = fn();
    if (value) return value;
    await wait(80);
  }
  throw Error(`Timed out: ${String(fn).slice(0, 130)}`);
}
const win = () => frame.contentWindow,
  doc = () => frame.contentDocument,
  reading = () => win().vehicleReading?.();
function loadTiming() {
  const page = win(),
    r = reading();
  const latestResource = Math.round(
    Math.max(
      0,
      ...page.performance
        .getEntriesByType("resource")
        .map((entry) => entry.responseEnd),
    ),
  );
  return {
    firstFrameMs: Math.round(r.firstFrameMs),
    glbDownloadMs: Math.round(r.downloadMs),
    decodeMs: Math.round(r.decodeMs),
    lastResourceMs: latestResource,
    visibility: doc().visibilityState,
    resources: page.performance
      .getEntriesByType("resource")
      .filter((entry) =>
        /\.(?:js|glb|json)$/.test(new URL(entry.name).pathname),
      )
      .map((entry) => ({
        file: new URL(entry.name).pathname.split("/").at(-1),
        startMs: Math.round(entry.startTime),
        endMs: Math.round(entry.responseEnd),
        transferBytes: entry.transferSize,
      })),
  };
}
const button = (name) =>
  [...doc().querySelectorAll("button")].find(
    (b) =>
      b.matches(":enabled") &&
      (b.getAttribute("aria-label") || b.textContent.trim()) === name,
  );
async function click(name) {
  const b = await until(() => button(name));
  b.click();
  await wait(160);
}
async function step(label, operation) {
  output.textContent = label;
  result.current = label;
  await operation();
  result.checks.push(label);
}
try {
  await until(() => reading()?.frames > 0);
  result.viewport = [win().innerWidth, win().innerHeight];
  result.firstMs = reading().firstFrameMs;
  result.load = loadTiming();
  result.tier = reading().tier;
  const unique = `Audit ${Date.now().toString(36)}`;
  await step("Showroom and configuration history", async () => {
    await click("Gallery");
    await until(
      () => button("Gallery")?.getAttribute("aria-pressed") === "true",
    );
    await click("Configure");
    await click("Atlantic Blue");
    const blue = reading().colors.finish;
    await click("Undo");
    await until(() => reading().colors.finish !== blue);
    await click("Redo");
    await until(() => reading().colors.finish === blue);
  });
  await step("Inspection playback and isolation", async () => {
    await click("Inspect");
    await click("Assemblies");
    await click("Disassemble");
    await until(
      () =>
        doc().querySelector('[aria-label="Assembly separation"]')?.value ===
        "100",
    );
    await click("Powertrain & drive");
    await click("Isolate");
    await click("Restore inspection");
    await until(
      () =>
        doc().querySelector('[aria-label="Assembly separation"]')?.value ===
        "0",
    );
  });
  let link;
  await step("Local save, duplicate and share", async () => {
    await click("Builds");
    const field = doc().querySelector('input[maxlength="64"]');
    Object.getOwnPropertyDescriptor(
      win().HTMLInputElement.prototype,
      "value",
    ).set.call(field, unique);
    field.dispatchEvent(new (win().Event)("input", { bubbles: true }));
    await click("Save current build");
    await until(() => button(unique));
    await click("Duplicate");
    await until(() => button(`${unique} copy`));
    await click("Share current build");
    link = await until(() => doc().querySelector("input[readonly]")?.value);
  });
  await step("Persistent record and portable restore", async () => {
    win().location.reload();
    await until(() => !reading());
    await until(() => reading()?.frames > 0);
    result.reload = loadTiming();
    await click("Builds");
    await click(unique);
    await click("Restore build");
    await until(
      () => button("Gallery")?.getAttribute("aria-pressed") === "true",
    );
    await click("Coastal Overlook");
    await until(
      () => button("Coastal Overlook")?.getAttribute("aria-pressed") === "true",
    );
    win().location.hash = new URL(link).hash;
    await until(
      () => button("Gallery")?.getAttribute("aria-pressed") === "true",
    );
  });
  await step("Photography JPEG encoding", async () => {
    await click("Photography");
    let captured;
    // Capture the generated JPEG before handing it to the host's download UI.
    const anchor = win().HTMLAnchorElement.prototype,
      original = anchor.click;
    anchor.click = async function () {
      if (!this.download) return original.call(this);
      const b = await (await win().fetch(this.href)).blob();
      const image = new (win().Image)();
      image.src = this.href;
      await image.decode();
      captured = {
        type: b.type,
        bytes: b.size,
        width: image.width,
        height: image.height,
      };
    };
    try {
      await click("Export JPEG");
      await until(() => captured);
      if (
        captured.type !== "image/jpeg" ||
        Math.max(captured.width, captured.height) !== 3840
      )
        throw Error("Unexpected JPEG");
      result.export = captured;
    } finally {
      anchor.click = original;
    }
  });
  await click("Showroom");
  result.ok = true;
  delete result.current;
} catch (e) {
  result.error = String(e.message);
  result.state = doc()?.body.textContent.slice(-450);
}
output.textContent = result.ok
  ? `Passed · ${result.checks.length} native workflows`
  : result.error;
await fetch(
  "/__qa/result?client=" +
    encodeURIComponent(
      new URLSearchParams(location.search).get("client") || "native",
    ),
  { method: "POST", body: JSON.stringify(result) },
);
