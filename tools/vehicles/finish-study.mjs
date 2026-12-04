// Compare actual browser pixels under the three lighting rigs at a matched camera pose.
import { chromium } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const output = process.env.REVIEW_DIR ?? "assets/generated/configuration";
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  channel: "chromium",
  args:
    process.platform === "darwin" ? ["--enable-gpu", "--use-angle=metal"] : [],
});
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    reducedMotion: "reduce",
  });
  await p.goto(
    `${process.env.STUDY_URL ?? "http://127.0.0.1:4183"}/?classic&measure`,
  );
  await p.getByRole("button", { name: "Configure", exact: true }).click();
  const paint = p.getByRole("region", { name: "Exterior", exact: true });
  await paint.getByRole("button", { name: "Atlantic Blue" }).click();
  await paint.getByText("Advanced material").click();
  const tiles = [];
  const rooms = ["Architectural", "Gallery", "Coastal Overlook"];
  const finishes = [
    "Gloss",
    "Satin",
    "Matte",
    "Metallic",
    "Pearlescent",
    "Low limits",
    "High limits",
  ];
  for (const finish of finishes) {
    if (finish.endsWith("limits")) {
      const high = finish === "High limits";
      // Enable the coat before editing its roughness. Switch it off last for the low endpoint.
      const labels = high
        ? [
            "Clearcoat",
            "Metallic",
            "Roughness",
            "Coat roughness",
            "Pearlescence",
          ]
        : [
            "Metallic",
            "Roughness",
            "Coat roughness",
            "Pearlescence",
            "Clearcoat",
          ];
      for (const label of labels)
        await paint
          .getByRole("slider", { name: label, exact: true })
          .press(high ? "End" : "Home");
    } else
      await paint.getByRole("button", { name: finish, exact: true }).click();
    for (const room of rooms) {
      await p.getByRole("button", { name: room, exact: true }).click();
      await p.locator("canvas").waitFor();
      await p.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      const pixels = await p
        .locator("canvas")
        .screenshot({ type: "jpeg", quality: 90 });
      tiles.push({ finish, room, data: pixels.toString("base64") });
    }
  }
  const jpg = await p.evaluate(
    async ({ tiles, rooms, finishes }) => {
      const canvas = document.createElement("canvas");
      const width = 384,
        height = 208,
        labelHeight = 30;
      canvas.width = width * rooms.length;
      canvas.height = (height + labelHeight) * finishes.length;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#172019";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.font = "16px system-ui";
      ctx.fillStyle = "#faf8ef";
      for (const { finish, room, data } of tiles) {
        const img = await createImageBitmap(
          await (await fetch(`data:image/jpeg;base64,${data}`)).blob(),
        );
        const x = rooms.indexOf(room) * width,
          y = finishes.indexOf(finish) * (height + labelHeight);
        const crop = Math.min(img.height, (img.width * height) / width);
        ctx.drawImage(
          img,
          0,
          (img.height - crop) / 2,
          img.width,
          crop,
          x,
          y,
          width,
          height,
        );
        img.close();
        ctx.fillText(`${finish} · ${room}`, x + 10, y + height + 21);
      }
      return canvas.toDataURL("image/jpeg", 0.91).split(",")[1];
    },
    { rooms, finishes, tiles },
  );
  await writeFile(`${output}/finish_study.jpg`, Buffer.from(jpg, "base64"));
} finally {
  await browser.close();
}
