import { StudioPanel } from "../showroom/StudioPanel";
import { HistoryActions } from "../configuration/Panel";
import type { History, Edit } from "../configuration/history";
import { useState, useEffect, useMemo, useRef } from "react";
import type { Configuration, Vehicle, Finish } from "../vehicles/contract";
import {
  buildId,
  readShelf,
  writeRecord,
  renameRecord,
  deleteRecord,
  resolveBuild,
  shareURL,
  type Snapshot,
  type Saved,
} from "./records";
function differences(v: Vehicle, a: Configuration, b: Configuration) {
  const rows: { label: string; a: string; b: string }[] = [];
  for (const g of v.variants) {
    const name = (c: Configuration) =>
      g.options.find((o) => o.id === c.variants[g.id])?.label ?? "—";
    if (name(a) !== name(b))
      rows.push({ label: g.label, a: name(a), b: name(b) });
  }
  for (const m of v.materials) {
    const finishValue = (c: Configuration, key: keyof Finish) => {
      const value = c.materials[m.id]?.[key];
      return key === "color"
        ? (m.palette?.find(
            (p) => p.color.toLowerCase() === value?.toString().toLowerCase(),
          )?.label ?? String(value))
        : String(value ?? "—");
    };
    for (const key of m.properties)
      if (finishValue(a, key) !== finishValue(b, key))
        rows.push({
          label:
            m.label +
            " · " +
            {
              metalness: "Metallic",
              clearcoatRoughness: "Coat roughness",
              clearcoat: "Clearcoat",
              color: "Colour",
              surface: "Surface",
              roughness: "Roughness",
              iridescence: "Iridescence",
            }[key],
          a: finishValue(a, key),
          b: finishValue(b, key),
        });
  }
  return rows;
}
export function BuildPanel({
  vehicle,
  history,
  edit,
  make,
  thumbnail,
  restore,
  preview,
  viewsOpen,
  closeViews,
}: {
  viewsOpen: boolean;
  closeViews: () => void;
  vehicle: Vehicle;
  history: History;
  edit: (action: Edit) => void;
  make: () => Snapshot;
  thumbnail: () => Promise<Blob> | undefined;
  restore: (s: Snapshot) => void;
  preview: (c: Configuration | null) => void;
}) {
  const newRowFocus = useRef("");
  const [rows, setRows] = useState<Saved[]>([]),
    [selected, select] = useState(""),
    [other, selectOther] = useState(""),
    [side, setSide] = useState<"A" | "B">("A"),
    [compare, setCompare] = useState(false);
  const [name, setName] = useState(""),
    [renaming, setRenaming] = useState<string | null>(null),
    [notice, announce] = useState(""),
    [link, setLink] = useState(""),
    [confirm, setConfirm] = useState(false);
  useEffect(() => {
    async function load() {
      try {
        setRows(await readShelf());
      } catch {
        announce("Local storage is unavailable.");
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  const mine = rows.filter((r) => r.build.vehicleId === vehicle.id),
    a = mine.find((r) => r.id === selected) ?? mine[0],
    candidates = mine.filter(
      (r) =>
        r !== a &&
        r.build.configurationVersion === vehicle.configurationVersion,
    ),
    b = candidates.find((r) => r.id === other) ?? candidates[0];
  const pair = useMemo(
    () =>
      compare &&
      a &&
      b &&
      a.build.configurationVersion === vehicle.configurationVersion
        ? ([
            resolveBuild(vehicle, a.build),
            resolveBuild(vehicle, b.build),
          ] as const)
        : null,
    [compare, vehicle, a, b],
  );
  useEffect(() => {
    preview(pair?.[side === "A" ? 0 : 1] ?? null);
    return () => preview(null);
  }, [preview, pair, side]);
  async function store(action: () => Promise<unknown>, message: string) {
    try {
      await action();
      setRows(await readShelf());
      announce(message);
      setConfirm(false);
      setRenaming(null);
    } catch {
      announce(
        "Could not update local builds. Check available browser storage.",
      );
    }
  }
  const [saving, setSaving] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const clean = name.trim();
  async function save() {
    if (saving || !clean) return;
    setSaving(true);
    await store(async () => {
      const id = buildId(),
        build = make();
      let image: string | undefined;
      try {
        const blob = await thumbnail();
        if (blob && blob.size < 80000)
          image = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
          });
      } catch {
        /* A configuration can also be saved without a photograph. */
      }
      const record = { id, name: clean, build };
      try {
        await writeRecord({ ...record, image });
      } catch (error) {
        if (
          !image ||
          !(error instanceof DOMException) ||
          error.name !== "QuotaExceededError"
        )
          throw error;
        await writeRecord(record);
      }
      newRowFocus.current = id;
      select(id);
      setName((value) => (value.trim() === clean ? "" : value));
    }, "Build saved.");
    setSaving(false);
  }
  async function copy(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      announce("Build link copied.");
    } catch {
      requestAnimationFrame(() => {
        field.current?.focus();
        field.current?.select();
      });
      announce("Select and copy the build link.");
    }
  }
  async function share() {
    try {
      const url = shareURL(make());
      setLink(url);
      await copy(url);
    } catch {
      announce("Could not create the link.");
    }
  }
  const changes = pair ? differences(vehicle, ...pair) : [];
  return (
    <StudioPanel
      label="Build library"
      title={pair ? "Comparison" : "Build library"}
      className="atelier"
      viewsOpen={viewsOpen}
      closeViews={closeViews}
      footer={!pair && <HistoryActions history={history} edit={edit} />}
    >
      {pair && a && b ? (
        <>
          <div className="compare-switch">
            {(
              [
                ["A", a],
                ["B", b],
              ] as const
            ).map(([id, r]) => (
              <button
                type="button"
                key={id}
                aria-pressed={side === id}
                onClick={() => setSide(id)}
              >
                <small>{id}</small>
                {r.name}
              </button>
            ))}
          </div>
          <label className="atelier-field">
            Compare with
            <select value={b.id} onChange={(e) => selectOther(e.target.value)}>
              {candidates.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
          <h3>Configuration differences</h3>
          {changes.length === 0 ? (
            <p>Both builds have the same specification.</p>
          ) : (
            <dl className="differences">
              {changes.map((d) => (
                <div key={d.label}>
                  <dt>{d.label}</dt>
                  <dd>
                    <span>
                      <b>A</b> {d.a}
                    </span>
                    <span>
                      <b>B</b> {d.b}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          )}
          <button
            type="button"
            className="text-action"
            onClick={() => setCompare(false)}
          >
            Exit comparison
          </button>
        </>
      ) : (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void save();
            }}
          >
            <label className="atelier-field">
              Build name
              <input
                maxLength={64}
                placeholder="Name your build"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="library-actions">
              <button
                type="submit"
                className="ink-action"
                disabled={!clean || saving}
              >
                {saving ? "Saving…" : "Save current build"}
              </button>
              <button type="button" onClick={share}>
                Share current build
              </button>
            </div>
          </form>
          {link && (
            <div className="share-result">
              <label className="atelier-field">
                Build link
                <input
                  ref={field}
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              </label>
              <button
                type="button"
                className="text-action"
                onClick={() => copy(link)}
              >
                Copy link
              </button>
            </div>
          )}
          <small role="status">{notice}</small>
          <h3>
            Saved on this device <span>{mine.length}</span>
          </h3>
          {!a ? (
            <p>
              Name your first build above to keep this configuration and camera
              view.
            </p>
          ) : (
            <>
              <div className="shelf">
                {mine.map((r) => (
                  <button
                    type="button"
                    key={r.id}
                    ref={(node) => {
                      if (node && newRowFocus.current === r.id) {
                        newRowFocus.current = "";
                        node.focus({ preventScroll: true });
                        node.scrollIntoView({ block: "nearest" });
                      }
                    }}
                    aria-pressed={a.id === r.id}
                    onClick={() => {
                      select(r.id);
                      setConfirm(false);
                      setRenaming(null);
                    }}
                  >
                    {r.image ? (
                      <img src={r.image} width="76" height="50" alt="" />
                    ) : (
                      <i className="build-palette" aria-hidden="true">
                        {Object.entries(r.build.materials)
                          .filter(
                            ([, m]) =>
                              typeof m.color === "string" &&
                              /^#[0-9a-f]{6}$/i.test(m.color),
                          )
                          .slice(0, 3)
                          .map(([slot, m]) => (
                            <b
                              key={slot}
                              style={{ backgroundColor: String(m.color) }}
                            />
                          ))}
                      </i>
                    )}
                    {r.name}
                  </button>
                ))}
              </div>
              <div className="library-actions">
                <button
                  type="button"
                  disabled={
                    a.build.configurationVersion !==
                    vehicle.configurationVersion
                  }
                  onClick={() => {
                    restore(a.build);
                  }}
                >
                  Restore build
                </button>
                <button
                  type="button"
                  disabled={
                    !b ||
                    a.build.configurationVersion !==
                      vehicle.configurationVersion
                  }
                  onClick={() => {
                    announce("");
                    setSide("A");
                    setCompare(true);
                  }}
                >
                  Compare builds
                </button>
              </div>
              <div className="library-actions secondary">
                <button
                  type="button"
                  onClick={() =>
                    store(async () => {
                      const id = buildId();
                      await writeRecord({
                        ...a,
                        id,
                        name: `${a.name.slice(0, 59)} copy`,
                      });
                      newRowFocus.current = id;
                      select(id);
                    }, "Build duplicated.")
                  }
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirm(false);
                    setRenaming(a.name);
                  }}
                >
                  Rename
                </button>
                <button type="button" onClick={() => setConfirm(!confirm)}>
                  Delete
                </button>
              </div>
              {renaming !== null && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (renaming.trim())
                      void store(
                        () => renameRecord(a.id, renaming.trim()),
                        "Build renamed.",
                      );
                  }}
                >
                  <label className="atelier-field">
                    New name
                    <input
                      maxLength={64}
                      value={renaming}
                      onChange={(e) => setRenaming(e.target.value)}
                    />
                  </label>
                  <div className="library-actions">
                    <button
                      type="submit"
                      disabled={!renaming.trim() || renaming.trim() === a.name}
                    >
                      Apply name
                    </button>
                    <button type="button" onClick={() => setRenaming(null)}>
                      Cancel rename
                    </button>
                  </div>
                </form>
              )}
              {confirm && (
                <div className="library-actions">
                  <button
                    type="button"
                    onClick={() =>
                      store(() => deleteRecord(a.id), "Build deleted.")
                    }
                  >
                    Delete “{a.name}”
                  </button>
                  <button type="button" onClick={() => setConfirm(false)}>
                    Cancel
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </StudioPanel>
  );
}
