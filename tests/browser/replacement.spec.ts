import { expect, test } from "@playwright/test";
import legacy from "../../docs/reviews/replacement/legacy.json" with {
  type: "json",
};

test("opens a retired asset revision and its local build with the current car and room", async ({
  page,
}) => {
  await page.goto(`/?classic&measure${legacy.hash}`);
  const read = () => page.evaluate(() => window.vehicleReading?.());
  await expect
    .poll(async () => (await read())?.colors.coachwork)
    .toBe("416b82");
  expect((await read())?.visible.foil).toBe(true);
  await expect(
    page.getByRole("button", { name: "Cape Road", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Builds", exact: true }).click();
  await page.getByLabel("Build name").fill("Initialise library");
  await page.getByRole("button", { name: "Save current build" }).click();
  await page.evaluate(
    (row) =>
      new Promise<void>((resolve, reject) => {
        const req = indexedDB.open("averenne.builds");
        req.onsuccess = () => {
          const db = req.result,
            tx = db.transaction("builds", "readwrite");
          tx.objectStore("builds").put(row);
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
    legacy.record,
  );
  await page.goto("/?classic&measure");
  await page.reload();
  await page
    .getByLabel("Vehicle", { exact: true })
    .selectOption({ label: "Averenne Rill" });
  await page.getByRole("button", { name: "Builds", exact: true }).click();
  await page.getByRole("button", { name: "Pass sprint", exact: true }).click();
  await page
    .getByRole("button", { name: "Restore build", exact: true })
    .click();
  await expect
    .poll(async () => (await read())?.colors.coachwork)
    .toBe("416b82");
  expect((await read())?.visible.foil).toBe(true);
  await expect(
    page.getByRole("button", { name: "Cape Road", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("keeps the public lineup separate and handles retired bindings and incompatible shares", async ({
  page,
}) => {
  await page.goto("/?classic");
  const vehicles = page.getByLabel("Vehicle", { exact: true });
  await expect(vehicles.locator("option")).toHaveText(["Averenne SR1"]);
  await expect(
    page.getByRole("button", { name: "Cape Road", exact: true }),
  ).toHaveCount(0);
  await page.goto(`/?classic${legacy.hash}`);
  await expect(
    page.getByRole("button", { name: "Cape Road", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const follow = async (changes: Record<string, unknown>) => {
    const hash = Buffer.from(
      JSON.stringify({ ...legacy.record.build, ...changes }),
    ).toString("base64url");
    await page.goto(`/?classic#build=${hash}`);
  };
  await follow({
    room: "retired_perch",
    variants: { foreplane: "obsolete_foil" },
  });
  await expect(
    page.getByText("Build restored in the default environment."),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Architectural", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Configure", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Road skid", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await follow({ configurationVersion: 570 });
  await expect(
    page.getByText(/requires a different vehicle or configuration version/),
  ).toBeVisible();
  await follow({ vehicleId: "retired_vehicle" });
  await expect(
    page.getByText("The shared vehicle is unavailable."),
  ).toBeVisible();
});

test("reports a broken prepared binding and recovers by selecting a different asset", async ({
  page,
}) => {
  await page.route("**/models/rill/*/definition.json", async (route) => {
    const response = await route.fetch();
    const definition = await response.json();
    definition.components.bonnet.node = "missing_pressing";
    await route.fulfill({ json: definition });
  });
  await page.goto("/?classic&measure");
  const select = page.getByLabel("Vehicle", { exact: true });
  await select.selectOption({ label: "Averenne Rill" });
  await expect(page.getByText(/missing_pressing/)).toBeVisible();
  await select.selectOption({ label: "Averenne SR1" });
  await expect
    .poll(() => page.evaluate(() => window.vehicleReading?.()?.id))
    .toBe("sr1");
});

test("manual vehicle selection cancels a delayed shared restore", async ({
  page,
}) => {
  let release = () => {};
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  const request = page.waitForRequest(/\/models\/rill\/.*\.glb$/);
  await page.route(
    "**/models/rill/**/*.glb",
    async (route) => {
      await delayed;
      await route.continue();
    },
    { times: 1 },
  );
  await page.goto(`/?classic&measure${legacy.hash}`);
  const vehicle = page.getByLabel("Vehicle", { exact: true });
  try {
    await request;
    await vehicle.selectOption("sr1");
    await page.waitForFunction(() => window.vehicleReading?.().id === "sr1");
  } finally {
    release();
  }
  await vehicle.selectOption("rill");
  await page.waitForFunction(
    () =>
      window.vehicleReading?.().id === "rill" &&
      (window.vehicleReading?.().frames ?? 0) > 0,
  );
  await expect(
    page.getByRole("button", { name: "Architectural", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(() => window.vehicleReading?.().visible.foil),
  ).toBe(false);
});
