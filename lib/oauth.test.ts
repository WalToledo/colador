import { describe, expect, it } from "vitest";
import { challengeS256, elegirClaves, origenOAuth } from "./oauth";

describe("oauth", () => {
  it("PKCE S256 = base64url(sha256(verifier)), valor calculado con openssl", async () => {
    expect(await challengeS256("dBjftJeZ4CVP-mJ92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe("ngF5GsXcbwljx6u133FFr3Xht9xooA_DuaX_3QwODtc");
  });

  it("vuelve a localhost:3000 en local y al dominio de producción en cualquier otro host", () => {
    expect(origenOAuth("http://localhost:3123")).toBe("http://localhost:3000");
    expect(origenOAuth("https://colador-eta.vercel.app")).toBe("https://colador-rls.vercel.app");
  });

  it("prefiere publishable/secret y cae a anon/service_role", () => {
    expect(
      elegirClaves([
        { name: "anon", type: "legacy", api_key: "a" },
        { name: "service_role", type: "legacy", api_key: "s" },
        { name: "default", type: "publishable", api_key: "p" },
        { name: "default", type: "secret", api_key: "x" },
      ]),
    ).toEqual({ publica: "p", secreta: "x" });
    expect(elegirClaves({ api_keys: [{ name: "anon", api_key: "a" }, { name: "service_role", api_key: "s" }] })).toEqual({ publica: "a", secreta: "s" });
    expect(elegirClaves([{ type: "secret", api_key: null }, { type: "publishable", api_key: "p" }])).toBeNull();
  });
});
