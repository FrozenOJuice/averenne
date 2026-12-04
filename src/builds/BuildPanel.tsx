import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Selector } from "../showroom/Instruments";
import { Icon } from "../showroom/Icon";
import { StudioPanel } from "../showroom/StudioPanel";
import { HistoryActions } from "../configuration/Panel";
import type { History, Edit } from "../configuration/history";
import type { Configuration, Vehicle, Finish } from "../vehicles/contract";
import "./garage.css";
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

function BuildImage({ build }: { build: Saved }) {
  if (build.image)
    return <img src={build.image} width="76" height="50" alt="" />;
  return (
    <i className="build-palette" aria-hidden="true">
      {Object.entries(build.build.materials)
        .filter(
          ([, material]) =>
            typeof material.color === "string" &&
            /^#[0-9a-f]{6}$/i.test(material.color),
        )
        .slice(0, 3)
        .map(([slot, material]) => (
          <b key={slot} style={{ backgroundColor: String(material.color) }} />
        ))}
    </i>
  );
}

function BuildOptions({
  name,
  actions,
}: {
  name: string;
  actions: {
    label: string;
    run: () => void;
    disabled?: boolean;
    danger?: boolean;
  }[];
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const close = () => ref.current?.hidePopover();
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [open]);
  function dismiss() {
    ref.current?.hidePopover();
    trigger.current?.focus({ preventScroll: true });
  }
  function closeOnEscape(event: KeyboardEvent) {
    if (event.key !== "Escape" || !ref.current?.matches(":popover-open"))
      return;
    event.preventDefault();
    event.stopPropagation();
    dismiss();
  }
  return (
    <>
      <button
        className="garage-more"
        type="button"
        ref={trigger}
        popoverTarget={id}
        aria-haspopup="dialog"
        aria-label={`Manage ${name}`}
        onClick={(event) => event.currentTarget.focus({ preventScroll: true })}
        onKeyDown={closeOnEscape}
      >
        Manage
      </button>
      <div
        id={id}
        ref={ref}
        popover="auto"
        role="dialog"
        aria-label={`Options for ${name}`}
        className="garage-options"
        onBeforeToggle={(event) => {
          if (event.newState === "open")
            delete event.currentTarget.dataset.positioned;
        }}
        onToggle={(event) => {
          const menu = event.currentTarget;
          const visible = event.newState === "open";
          setOpen(visible);
          const anchor = trigger.current?.getBoundingClientRect();
          if (!visible || !anchor) return;
          const width = menu.offsetWidth;
          const height = menu.offsetHeight;
          const header = menu
            .closest(".exhibition")
            ?.querySelector(".exhibition-header");
          const top = (header?.getBoundingClientRect().bottom ?? 0) + 6;
          const y =
            anchor.bottom + height + 16 <= innerHeight
              ? anchor.bottom + 6
              : anchor.top - height - 6;
          menu.style.left = `${Math.max(8, Math.min(anchor.right - width, innerWidth - width - 8))}px`;
          menu.style.top = `${Math.max(top, Math.min(y, innerHeight - height - 8))}px`;
          menu.dataset.positioned = "";
          menu
            .querySelector<HTMLButtonElement>("button:enabled")
            ?.focus({ preventScroll: true });
        }}
        onKeyDown={closeOnEscape}
      >
        {actions.map(({ label, run, disabled, danger }) => (
          <button
            type="button"
            key={label}
            disabled={disabled}
            data-danger={danger || undefined}
            onClick={() => {
              dismiss();
              run();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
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
            " (" +
            {
              metalness: "Metallic",
              clearcoatRoughness: "Coat roughness",
              clearcoat: "Clearcoat",
              color: "Colour",
              surface: "Surface",
              roughness: "Roughness",
              iridescence: "Iridescence",
            }[key] +
            ")",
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
  exit,
}: {
  viewsOpen: boolean;
  closeViews: () => void;
  exit?: () => void;
  vehicle: Vehicle;
  history: History;
  edit: (action: Edit) => void;
  make: () => Snapshot;
  thumbnail: () => Promise<Blob> | undefined;
  restore: (s: Snapshot) => void;
  preview: (c: Configuration | null) => void;
}) {
  const garage = !!exit;
  const newRowFocus = useRef("");
  const saveTrigger = useRef<HTMLButtonElement>(null);
  const saveField = useRef<HTMLInputElement>(null);
  const renameField = useRef<HTMLInputElement>(null);
  const deleteCancel = useRef<HTMLButtonElement>(null);
  const compareTrigger = useRef<HTMLButtonElement>(null);
  const compareBack = useRef<HTMLButtonElement>(null);
  const [rows, setRows] = useState<Saved[]>([]),
    [selected, select] = useState(""),
    [other, selectOther] = useState(""),
    [side, setSide] = useState<"A" | "B">("A"),
    [compare, setCompare] = useState(false);
  const [loading, setLoading] = useState(true),
    [saveOpen, setSaveOpen] = useState(false),
    [name, setName] = useState(""),
    [renaming, setRenaming] = useState<string | null>(null),
    [notice, announce] = useState(""),
    [link, setLink] = useState<{ url: string; saved: string | null } | null>(
      null,
    ),
    [confirm, setConfirm] = useState(false);
  useEffect(() => {
    async function load() {
      try {
        setRows(await readShelf());
      } catch {
        announce("Local storage is unavailable.");
      } finally {
        setLoading(false);
      }
    }
    load();
    window.addEventListener("focus", load);
    return () => window.removeEventListener("focus", load);
  }, []);
  const mine = rows.filter((r) => r.build.vehicleId === vehicle.id),
    a = mine.find((r) => r.id === selected) ?? (garage ? undefined : mine[0]),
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
  }, [preview, pair, side]);
  useEffect(() => () => preview(null), [preview]);

  const comparing = !!pair;
  const renameOpen = renaming !== null;
  useEffect(() => {
    if (saveOpen) saveField.current?.focus();
  }, [saveOpen]);
  useEffect(() => {
    if (renameOpen) renameField.current?.focus();
  }, [renameOpen]);
  useEffect(() => {
    if (garage && confirm) deleteCancel.current?.focus();
  }, [confirm, garage]);
  useEffect(() => {
    if (comparing && compareBack.current) {
      compareBack.current
        .closest("aside")
        ?.querySelector(".panel-content")
        ?.scrollTo(0, 0);
      compareBack.current.focus();
    }
  }, [comparing]);
  useEffect(() => {
    if (compare && !comparing) setCompare(false);
  }, [compare, comparing]);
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
      setSaveOpen(false);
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
  async function share(saved?: Saved) {
    try {
      const url = shareURL(saved?.build ?? make());
      setLink({ url, saved: saved?.id ?? null });
      await copy(url);
    } catch {
      announce("Could not create the link.");
    }
  }
  function duplicate(row: Saved) {
    return store(async () => {
      const id = buildId();
      await writeRecord({ ...row, id, name: `${row.name.slice(0, 59)} copy` });
      newRowFocus.current = id;
      select(id);
      setLink(null);
    }, "Build duplicated.");
  }
  function startRename(row: Saved) {
    setConfirm(false);
    setRenaming(row.name);
  }
  function startComparison() {
    announce("");
    setConfirm(false);
    setRenaming(null);
    setSide("A");
    setCompare(true);
  }
  function endComparison() {
    setCompare(false);
    requestAnimationFrame(() => compareTrigger.current?.focus());
  }
  function choose(row: Saved) {
    select(garage && row === a ? "" : row.id);
    setConfirm(false);
    setRenaming(null);
    if (link?.saved) setLink(null);
  }
  const garageId = useId();
  const Select = exit ? Selector : "select";
  const changes = pair ? differences(vehicle, ...pair) : [];
  const selectedCompatible =
    a?.build.configurationVersion === vehicle.configurationVersion;
  function focusNewRow(node: HTMLButtonElement | null, row: Saved) {
    if (node && newRowFocus.current === row.id) {
      newRowFocus.current = "";
      node.focus({ preventScroll: true });
      node.scrollIntoView({ block: "nearest" });
    }
  }
  function shareResult(url: string) {
    return (
      <div className="share-result">
        <label className="atelier-field">
          Build link
          <input
            ref={field}
            readOnly
            value={url}
            onFocus={(event) => event.target.select()}
          />
        </label>
        <button type="button" className="text-action" onClick={() => copy(url)}>
          Copy link
        </button>
      </div>
    );
  }
  const saveForm = (
    <form
      className={garage ? "garage-edit" : undefined}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <label className="atelier-field">
        Build name
        <input
          ref={saveField}
          maxLength={64}
          placeholder={garage ? "e.g. Weekend touring" : "Name your build"}
          value={name}
          onChange={(event) => setName(event.target.value)}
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
        {garage ? (
          <button
            type="button"
            onClick={() => {
              setSaveOpen(false);
              requestAnimationFrame(() => saveTrigger.current?.focus());
            }}
          >
            Cancel
          </button>
        ) : (
          <button type="button" onClick={() => share()}>
            Share current build
          </button>
        )}
      </div>
    </form>
  );
  function editBuild(row: Saved) {
    return (
      <>
        {renaming !== null && (
          <form
            className={garage ? "garage-edit" : undefined}
            onSubmit={(event) => {
              event.preventDefault();
              if (renaming.trim())
                void store(async () => {
                  await renameRecord(row.id, renaming.trim());
                  if (garage) newRowFocus.current = row.id;
                }, "Build renamed.");
            }}
          >
            <label className="atelier-field">
              New name
              <input
                ref={renameField}
                maxLength={64}
                value={renaming}
                onChange={(event) => setRenaming(event.target.value)}
              />
            </label>
            <div className="library-actions">
              <button
                type="submit"
                disabled={!renaming.trim() || renaming.trim() === row.name}
              >
                Apply name
              </button>
              <button
                type="button"
                onClick={() => {
                  if (garage) newRowFocus.current = row.id;
                  setRenaming(null);
                }}
              >
                Cancel rename
              </button>
            </div>
          </form>
        )}
        {confirm && (
          <div className={garage ? "garage-delete" : undefined}>
            {garage && <p>Delete “{row.name}”?</p>}
            <div className="library-actions">
              <button
                type="button"
                data-danger={garage || undefined}
                onClick={() =>
                  store(async () => {
                    await deleteRecord(row.id);
                    if (garage) {
                      setLink(null);
                      const index = mine.findIndex(
                        (item) => item.id === row.id,
                      );
                      const next = mine[index + 1] ?? mine[index - 1];
                      if (next) newRowFocus.current = next.id;
                      else
                        requestAnimationFrame(() =>
                          saveTrigger.current?.focus(),
                        );
                    }
                  }, "Build deleted.")
                }
              >
                {garage ? "Delete build" : `Delete “${row.name}”`}
              </button>
              <button
                type="button"
                ref={deleteCancel}
                onClick={() => {
                  if (garage) newRowFocus.current = row.id;
                  setConfirm(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </>
    );
  }
  return (
    <StudioPanel
      label={garage ? "Garage" : "Build library"}
      title={
        pair
          ? garage
            ? "Compare builds"
            : "Comparison"
          : garage
            ? "Garage"
            : "Build library"
      }
      {...(exit ? { exit } : {})}
      {...(garage && pair
        ? {
            back: {
              label: "Back to saved builds",
              click: endComparison,
              ref: compareBack,
            },
          }
        : {})}
      className={garage ? "atelier garage-panel" : "atelier"}
      viewsOpen={viewsOpen}
      closeViews={closeViews}
      footer={
        garage ? (
          <div className="garage-status" role="status">
            {notice}
          </div>
        ) : (
          !pair && <HistoryActions history={history} edit={edit} />
        )
      }
    >
      {pair && a && b ? (
        <>
          <fieldset
            className={
              garage ? "compare-switch garage-compare" : "compare-switch"
            }
            aria-label="Build preview"
          >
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
                {garage ? (
                  <>
                    <BuildImage build={r} />
                    <span>
                      {r.name}
                      <small>{side === id ? "Previewing" : "Preview"}</small>
                    </span>
                  </>
                ) : (
                  <>
                    <small>{id}</small>
                    {r.name}
                  </>
                )}
              </button>
            ))}
          </fieldset>
          {(!garage || candidates.length > 1) && (
            <label className="atelier-field" htmlFor={`${garageId}-compare`}>
              Compare with
              <Select
                id={`${garageId}-compare`}
                caption="Compare with"
                value={b.id}
                onChange={(e) => selectOther(e.target.value)}
              >
                {candidates.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </label>
          )}
          <h3>Configuration differences</h3>
          {changes.length === 0 ? (
            <p>Both builds have the same specification.</p>
          ) : garage ? (
            <table className="garage-differences">
              <thead>
                <tr>
                  <th scope="col">Option</th>
                  <th scope="col">{a.name}</th>
                  <th scope="col">{b.name}</th>
                </tr>
              </thead>
              <tbody>
                {changes.map((change) => (
                  <tr key={change.label}>
                    <th scope="row">{change.label}</th>
                    <td>{change.a}</td>
                    <td>{change.b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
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
          {!garage && (
            <button
              type="button"
              className="text-action"
              onClick={endComparison}
            >
              Exit comparison
            </button>
          )}
        </>
      ) : garage ? (
        <>
          <section
            aria-labelledby={`${garageId}-current`}
            className="garage-current"
          >
            <h3 id={`${garageId}-current`}>Current build</h3>
            <div className="library-actions">
              <button
                ref={saveTrigger}
                type="button"
                className="ink-action"
                aria-expanded={saveOpen}
                onClick={() => setSaveOpen(!saveOpen)}
              >
                <Icon name="Save" /> Save build
              </button>
              <button type="button" onClick={() => share()}>
                <Icon name="Link" /> Share link
              </button>
            </div>
            {saveOpen && saveForm}
            {link && !link.saved && shareResult(link.url)}
          </section>
          <section
            aria-labelledby={`${garageId}-saved`}
            className="garage-library"
          >
            <h3 id={`${garageId}-saved`}>
              Saved builds <span>{mine.length}</span>
            </h3>
            {loading ? (
              <p>Loading builds…</p>
            ) : mine.length === 0 ? (
              <p>No builds saved on this device.</p>
            ) : (
              <ul className="garage-builds">
                {mine.map((row) => {
                  const active = row === a;
                  return (
                    <li
                      key={row.id}
                      className="garage-build"
                      data-selected={active || undefined}
                    >
                      <button
                        className="garage-record"
                        type="button"
                        aria-expanded={active}
                        aria-controls={`${garageId}-${row.id}`}
                        ref={(node) => focusNewRow(node, row)}
                        onClick={() => choose(row)}
                      >
                        <BuildImage build={row} />
                        <span>{row.name}</span>
                        <Icon name="Down" />
                      </button>
                      {active && (
                        <div
                          id={`${garageId}-${row.id}`}
                          className="garage-build-actions"
                        >
                          {!selectedCompatible && (
                            <p>Requires a different configuration version.</p>
                          )}
                          <div className="library-actions">
                            <button
                              type="button"
                              disabled={!selectedCompatible}
                              onClick={() => restore(row.build)}
                            >
                              Load build
                            </button>
                            {b && selectedCompatible && (
                              <button
                                type="button"
                                ref={compareTrigger}
                                onClick={startComparison}
                              >
                                Compare
                              </button>
                            )}
                            <BuildOptions
                              name={row.name}
                              actions={[
                                {
                                  label: "Share saved build",
                                  disabled: !selectedCompatible,
                                  run: () => {
                                    setConfirm(false);
                                    setRenaming(null);
                                    void share(row);
                                  },
                                },
                                {
                                  label: "Duplicate",
                                  run: () => void duplicate(row),
                                },
                                {
                                  label: "Rename",
                                  run: () => startRename(row),
                                },
                                {
                                  label: "Delete",
                                  danger: true,
                                  run: () => {
                                    setRenaming(null);
                                    setConfirm(true);
                                  },
                                },
                              ]}
                            />
                          </div>
                          {link?.saved === row.id && shareResult(link.url)}
                          {editBuild(row)}
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      ) : (
        <>
          {saveForm}
          {link && shareResult(link.url)}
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
                {mine.map((row) => (
                  <button
                    type="button"
                    key={row.id}
                    ref={(node) => focusNewRow(node, row)}
                    aria-pressed={a === row}
                    onClick={() => choose(row)}
                  >
                    <BuildImage build={row} />
                    <span>{row.name}</span>
                  </button>
                ))}
              </div>
              <div className="library-actions">
                <button
                  type="button"
                  disabled={!selectedCompatible}
                  onClick={() => restore(a.build)}
                >
                  Restore build
                </button>
                <button
                  type="button"
                  disabled={!b || !selectedCompatible}
                  onClick={startComparison}
                >
                  Compare builds
                </button>
              </div>
              <div className="library-actions secondary">
                <button type="button" onClick={() => duplicate(a)}>
                  Duplicate
                </button>
                <button type="button" onClick={() => startRename(a)}>
                  Rename
                </button>
                <button type="button" onClick={() => setConfirm(!confirm)}>
                  Delete
                </button>
              </div>
              {editBuild(a)}
            </>
          )}
        </>
      )}
    </StudioPanel>
  );
}
