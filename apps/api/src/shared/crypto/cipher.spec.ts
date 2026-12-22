import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Cipher } from "./cipher";

const unaClave = () => randomBytes(32).toString("base64");

describe("Cipher", () => {
  const cipher = Cipher.fromBase64(unaClave());

  it("gives back the bytes it encrypted", () => {
    const original = randomBytes(4096);

    const cifrado = cipher.encrypt(original);

    expect(cifrado.includes(original)).toBe(false);
    expect(cipher.decrypt(cifrado)).toEqual(original);
  });

  it("gives back an accented text, which travels as base64", () => {
    const original = "Postulación con ñandú — y 日本語";

    const cifrado = cipher.encryptText(original);

    expect(cifrado).toMatch(/^[A-Za-z0-9+/]+={0,2}$/);
    expect(cipher.decryptText(cifrado)).toBe(original);
  });

  it("round-trips an empty value", () => {
    expect(cipher.decrypt(cipher.encrypt(Buffer.alloc(0)))).toEqual(Buffer.alloc(0));
  });

  it("writes a version byte, an iv and a tag before the ciphertext", () => {
    const cifrado = cipher.encrypt(Buffer.from("abc"));

    expect(cifrado[0]).toBe(1);
    expect(cifrado).toHaveLength(1 + 12 + 16 + 3);
  });

  it("never writes the same payload twice", () => {
    const original = Buffer.from("la misma carta");

    expect(cipher.encrypt(original)).not.toEqual(cipher.encrypt(original));
  });

  it.each([
    ["version", 0],
    ["iv", 1],
    ["tag", 13],
    ["ciphertext", 29],
  ])("refuses a payload with an altered %s byte", (_parte, posicion) => {
    const cifrado = cipher.encrypt(Buffer.from("una carta de presentación"));
    cifrado.writeUInt8(cifrado.readUInt8(posicion) ^ 1, posicion);

    expect(() => cipher.decrypt(cifrado)).toThrow();
  });

  it("refuses a truncated payload", () => {
    const cifrado = cipher.encrypt(Buffer.from("una carta de presentación"));

    expect(() => cipher.decrypt(cifrado.subarray(0, cifrado.length - 1))).toThrow();
    expect(() => cipher.decrypt(cifrado.subarray(0, 28))).toThrow("Unreadable encrypted payload");
    expect(() => cipher.decrypt(Buffer.alloc(0))).toThrow("Unreadable encrypted payload");
  });

  it("refuses a payload written with another key", () => {
    const cifrado = Cipher.fromBase64(unaClave()).encrypt(Buffer.from("secreto"));

    expect(() => cipher.decrypt(cifrado)).toThrow();
  });
});
