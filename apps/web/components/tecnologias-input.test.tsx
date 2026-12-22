import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Tecnologia } from "@/models";
import { TecnologiasInput } from "./tecnologias-input";

function Formulario({ onSubmit = vi.fn() }: { onSubmit?: () => void }) {
  const [value, setValue] = useState<Tecnologia[]>([]);

  return (
    <form onSubmit={onSubmit}>
      <label htmlFor="tecnologias">Tecnologías</label>
      <TecnologiasInput id="tecnologias" value={value} onChange={setValue} />
      <output>{value.join("|")}</output>
    </form>
  );
}

describe("TecnologiasInput", () => {
  it("adds with the keyboard, without submitting the form around it", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<Formulario onSubmit={onSubmit} />);

    await user.type(screen.getByRole("combobox", { name: "Tecnologías" }), "spr{Enter}typesc{Enter}");

    expect(screen.getByRole("status")).toHaveTextContent("Spring|TypeScript");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("moves through the options with the arrows", async () => {
    const user = userEvent.setup();
    render(<Formulario />);

    await user.type(screen.getByRole("combobox"), "java");
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(/^Java$/);
    await user.keyboard("{ArrowDown}{Enter}");

    expect(screen.getByRole("status")).toHaveTextContent("JavaScript");
  });

  it("accepts nothing outside the list", async () => {
    const user = userEvent.setup();
    render(<Formulario />);

    await user.type(screen.getByRole("combobox"), "Cobol{Enter}");

    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });

  it("removes one by its button and the last one with Backspace, and offers it again", async () => {
    const user = userEvent.setup();
    render(<Formulario />);
    const input = screen.getByRole("combobox");

    await user.type(input, "docker{Enter}redis{Enter}aws{Enter}");
    await user.click(screen.getByRole("button", { name: "Quitar Docker" }));
    await user.type(input, "{Backspace}");
    expect(screen.getByRole("status")).toHaveTextContent("Redis");

    await user.type(input, "docker");
    expect(screen.getByRole("option", { name: "Docker" })).toBeInTheDocument();
  });
});
