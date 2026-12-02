import { lazy, Suspense } from "react";
import catalog from "./vehicles/catalog.json";
const Study = lazy(() => import("./study/Study"));
const Showroom = lazy(() => import("./showroom/Showroom"));
export function App() {
  const study =
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/$/, "") === "/study";
  return (
    <Suspense
      fallback={
        <main className="arrival" role="status">
          <p className="marque">Averenne</p>
          <span>{catalog[0]?.label}</span>
          <i>Performance, refined.</i>
        </main>
      }
    >
      {study ? <Study /> : <Showroom />}
    </Suspense>
  );
}
