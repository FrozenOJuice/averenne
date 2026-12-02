import { lazy, Suspense, useEffect } from "react";
import catalog from "./vehicles/catalog.json";
const featured = catalog[0];
const Study = lazy(() => import("./study/Study"));
export function App() {
  const isStudy =
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/$/, "") === "/study";
  useEffect(() => {
    if (!isStudy && featured)
      document.title = `${featured.label} — Averenne Automotive`;
  }, [isStudy]);
  if (isStudy)
    return (
      <Suspense
        fallback={
          <main className="foundation text-ivory" role="status">
            Loading rendering study…
          </main>
        }
      >
        <Study />
      </Suspense>
    );
  return (
    <main className="foundation text-ivory">
      <header className="masthead flex items-center justify-between gap-4">
        <p className="wordmark">
          Averenne <span>Automotive</span>
        </p>
        <a className="annotation study-link" href="/study">
          Open rendering study ↗
        </a>
      </header>
      <div className="model">
        <h1>
          <span className="sr-only">{featured?.label}</span>
          <span aria-hidden="true">{featured?.displayName}</span>
        </h1>
        <p className="tagline">Performance, refined.</p>
      </div>
    </main>
  );
}
