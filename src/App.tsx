import { Component, lazy, Suspense, type ReactNode } from "react";
import catalog from "./vehicles/catalog.json";
const Study = lazy(() => import("./study/Study"));
const Showroom = lazy(() => import("./showroom/Showroom"));
class StudioBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (this.state.failed)
      return (
        <main className="arrival">
          <p className="marque">Averenne</p>
          <h1>The studio could not open.</h1>
          <p role="alert">Check your connection, then reload the studio.</p>
          <button type="button" onClick={() => window.location.reload()}>
            Reload studio
          </button>
        </main>
      );
    return this.props.children;
  }
}
export function App() {
  const study =
    typeof window !== "undefined" &&
    window.location.pathname.replace(/\/$/, "") === "/study";
  return (
    <StudioBoundary>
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
    </StudioBoundary>
  );
}
