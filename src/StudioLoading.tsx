export function StudioLoading({
  vehicle,
  study = false,
}: {
  vehicle: string | undefined;
  study?: boolean;
}) {
  return (
    <div className="studio-loading">
      <p className="studio-loading-brand" aria-hidden="true">
        Averenne
      </p>
      <p role="status">
        {study ? "Loading studio…" : "Loading showroom…"}
        {vehicle && <span className="sr-only"> {vehicle}</span>}
      </p>
      <span className="studio-loading-track" aria-hidden="true" />
    </div>
  );
}
