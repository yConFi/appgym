import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { LoginForm } from "./LoginForm";

const html = renderToStaticMarkup(<LoginForm />);

it("labels both fields and lets password managers fill them", () => {
  for (const [label, attributes] of [
    ["Correo", ['type="email"', 'autoComplete="username"']],
    ["Contraseña", ['type="password"', 'autoComplete="current-password"']],
  ] as const) {
    const id = html.match(new RegExp(`<label[^>]*for="([^"]+)"[^>]*>${label}</label>`))?.[1];
    const input = html.match(/<input[^>]*>/g)?.find((tag) => tag.includes(`id="${id}"`));
    for (const attribute of attributes) expect(input).toContain(attribute);
    expect(input).toContain("required");
  }
});

it("submits with Enter through a submit button inside the form", () => {
  expect(html).toMatch(/<form.*<button[^>]*type="submit"[^>]*>Entrar<\/button>.*<\/form>/);
});

it("has the alert region ready before any error", () => {
  expect(html).toMatch(/<p[^>]*role="alert"[^>]*><\/p>/);
});

it("offers no sign-up and no password recovery", () => {
  expect(html).not.toContain("<a");
  expect(html).not.toMatch(/registr|crear|olvid/i);
});
