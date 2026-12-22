import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TallyMarks } from "./TallyMarks";

const render = (done: number, total: number) => {
  const html = renderToStaticMarkup(<TallyMarks done={done} total={total} />);
  return {
    html,
    done: html.match(/data-mark="done"/g)?.length ?? 0,
    pending: html.match(/data-mark="pending"/g)?.length ?? 0,
  };
};

describe("TallyMarks", () => {
  it("draws one mark per set and says the count in words", () => {
    const marks = render(2, 5);
    expect([marks.done, marks.pending]).toEqual([2, 3]);
    expect(marks.html).toContain(">2 de 5 series<");
  });

  it("hides the marks from assistive technology", () => {
    expect(render(1, 2).html).toMatch(/<span aria-hidden="true"[^>]*><span data-mark="done"/);
  });

  it("keeps extra sets visible when done exceeds total", () => {
    const marks = render(4, 3);
    expect([marks.done, marks.pending]).toEqual([4, 0]);
    expect(marks.html).toContain(">4 de 3 series<");
  });

  it("draws nothing for zero sets", () => {
    const marks = render(0, 0);
    expect([marks.done, marks.pending]).toEqual([0, 0]);
    expect(marks.html).toContain(">0 de 0 series<");
  });

  it("treats negative counts as zero", () => {
    const marks = render(-1, 2);
    expect([marks.done, marks.pending]).toEqual([0, 2]);
    expect(marks.html).toContain(">0 de 2 series<");
  });

  it("shows the count as visible text, not only as marks", () => {
    const { html } = render(3, 5);
    expect(html.match(/3 de 5 series/g)).toHaveLength(1);
    expect(html).toContain('<span class="text-base text-text">3 de 5 series</span>');
    expect(html).not.toContain("sr-only");
  });
});
