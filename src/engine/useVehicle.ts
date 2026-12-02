import { useEffect, useState } from "react";
import { fetchResource, loadVehicle, type LoadedVehicle } from "./asset";
import type { Subject } from "./Stage";
import { parseVehicle, type Tier } from "../vehicles/contract";

export function useVehicle(
  path: string,
  tier: Tier,
  attempt: number,
  graphicsFailed: boolean,
) {
  const [error, setError] = useState(""),
    [subject, setSubject] = useState<Subject | null>(null);
  // A retry starts a new request even when the URL and tier are unchanged.
  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt is the explicit retry signal.
  useEffect(() => {
    const controller = new AbortController();
    let owned: LoadedVehicle | undefined;
    setSubject(null);
    setError("");
    if (graphicsFailed) return;
    async function load() {
      const definition = parseVehicle(
        await (await fetchResource(path, controller.signal)).json(),
      );
      owned = await loadVehicle(definition, tier, controller.signal);
      if (controller.signal.aborted) {
        owned.dispose();
        return;
      }
      const view = definition.cameras[0];
      if (!view) throw new Error("Missing default view.");
      setSubject({
        definition,
        asset: owned,
        configuration: structuredClone(definition.defaults),
        view,
        open: {},
      });
    }
    load().catch((e: unknown) => {
      if (!controller.signal.aborted)
        setError(e instanceof Error ? e.message : "Vehicle load failed.");
    });
    return () => {
      controller.abort();
      owned?.dispose();
    };
  }, [path, tier, attempt, graphicsFailed]);
  return { error, subject, setSubject };
}
