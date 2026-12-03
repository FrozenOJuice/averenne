import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { App } from "./App";

it("exposes the full vehicle name and loading state in the document", () => {
  const text = renderToStaticMarkup(<App />).replace(/<[^>]+>/g, "");
  expect(text).toContain("Averenne SR1");
  expect(text).toContain("Opening the studio…");
});
