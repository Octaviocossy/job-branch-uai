import { describe, expect, it } from "vitest";
import { allowedExtension, storedContentType } from "./chat-attachment";

const UUID = "0b9f7f4e-3c56-4c0e-9d52-6f1f0c8a7e21";

describe("allowedExtension", () => {
  it.each([".pdf", ".docx", ".zip", ".rar", ".png", ".jpg", ".jpeg", ".webp"])("accepts %s", (extension) => {
    expect(allowedExtension(`archivo${extension}`)).toBe(extension);
  });

  it("lowercases the extension", () => {
    expect(allowedExtension("CV.PDF")).toBe(".pdf");
  });

  it.each(["virus.exe", "sin-extension", "cv.pdf.exe"])("refuses %s", (nombre) => {
    expect(allowedExtension(nombre)).toBeNull();
  });
});

describe("storedContentType", () => {
  it("gives the type of a name the storage wrote", () => {
    expect(storedContentType(`${UUID}.png`)).toBe("image/png");
    expect(storedContentType(`${UUID}.jpeg`)).toBe("image/jpeg");
  });

  it.each(["foto.png", `../${UUID}.png`, `${UUID}.exe`, `${UUID}.png/..`, "1797390715866-59210.png"])("refuses %s", (nombre) => {
    expect(storedContentType(nombre)).toBeNull();
  });
});
