import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ThemeToggle } from "./ThemeToggle";

describe("ThemeToggle", () => {
  const html = renderToStaticMarkup(<ThemeToggle />);

  it("offers the three themes in Spanish as one radio group", () => {
    expect(html).toContain("<fieldset");
    expect(html).toMatch(/<legend[^>]*>Tema<\/legend>/);
    expect(html.match(/type="radio"/g)).toHaveLength(3);
    expect(html.match(/>(Sistema|Claro|Oscuro)</g)).toEqual([">Sistema<", ">Claro<", ">Oscuro<"]);
  });

  it("selects nothing on the server, which cannot know the stored theme", () => {
    expect(html).not.toContain("checked");
  });
});
