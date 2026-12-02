import { HistoryActions } from "../configuration/Panel";
import type { History, Edit } from "../configuration/history";
import { useState, useEffect, useMemo, useRef } from "react";
import type { Configuration, Vehicle, Finish } from "../vehicles/contract";
import {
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
  restore,
  preview,
}: {
  vehicle: Vehicle;
  history: History;
  edit: (action: Edit) => void;
  make: () => Snapshot;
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
    [confirm, setConfirm] = useState(false),
    [expanded, expand] = useState(true);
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
  const clean = name.trim();
  async function share() {
    try {
      const url = shareURL(make());
      setLink(url);
      try {
        await navigator.clipboard.writeText(url);
        announce("Build link copied.");
      } catch {
        announce("Select and copy the build link.");
      }
    } catch {
      announce("Could not create the link.");
    }
  }
  const changes = pair ? differences(vehicle, ...pair) : [];
  return (
    <aside
      className={`config-panel atelier ${expanded ? "expanded" : ""}`}
      aria-label="Build library"
    >
      <header className="panel-head">
        <div>
          <span className="studio-caption">{vehicle.label}</span>
          <h2>{pair ? "Comparison" : "Build library"}</h2>
        </div>
        <button
          type="button"
          className="panel-toggle"
          aria-expanded={expanded}
          onClick={() => expand(!expanded)}
        >
          {expanded ? "Collapse" : "Expand"}
        </button>
      </header>
      <div className="panel-content">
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
              <select
                value={b.id}
                onChange={(e) => selectOther(e.target.value)}
              >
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
                type="button"
                className="ink-action"
                disabled={!clean}
                onClick={() =>
                  store(async () => {
                    const id = crypto.randomUUID();
                    await writeRecord({ id, name: clean, build: make() });
                    newRowFocus.current = id;
                    select(id);
                    setName((value) => (value === clean ? "" : value));
                  }, "Build saved.")
                }
              >
                Save current build
              </button>
              <button type="button" onClick={share}>
                Share current build
              </button>
            </div>
            {link && (
              <label className="atelier-field">
                Build link
                <input
                  readOnly
                  value={link}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            )}
            <h3>
              Saved on this device <span>{mine.length}</span>
            </h3>
            {!a ? (
              <p>Your saved builds for this vehicle will appear here.</p>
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
                        const id = crypto.randomUUID();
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
                        disabled={
                          !renaming.trim() || renaming.trim() === a.name
                        }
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
        <small role="status">{notice}</small>
      </div>
      {!pair && <HistoryActions history={history} edit={edit} />}
    </aside>
  );
}
