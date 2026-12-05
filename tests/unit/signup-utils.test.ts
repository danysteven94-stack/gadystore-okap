import { describe, it, expect } from "vitest";
import { normalizePhone, canonicalEmail, makeCode, hashCode, codesMatch, passwordProblem } from "@/lib/signup-utils";

describe("signup-utils (enskripsyon esè gratis)", () => {
  it("normalizePhone: chif sèlman, 8 chif lokal → 509…", () => {
    expect(normalizePhone("3712-3456")).toBe("50937123456");
    expect(normalizePhone("+509 3712 3456")).toBe("50937123456");
    expect(normalizePhone("12")).toBeNull();
    expect(normalizePhone("1234567890123456")).toBeNull();
  });
  it("canonicalEmail: gmail inyore pwen ak +etikèt", () => {
    expect(canonicalEmail("J.e.an+x@Gmail.com")).toBe("jean@gmail.com");
    expect(canonicalEmail("jean@googlemail.com")).toBe("jean@gmail.com");
    expect(canonicalEmail("a.b@yahoo.com")).toBe("a.b@yahoo.com");
  });
  it("kòd 6 chif ak konparezon", () => {
    const c = makeCode();
    expect(c).toMatch(/^\d{6}$/);
    expect(codesMatch(hashCode("A@x.com", c), hashCode("a@x.com", c))).toBe(true);
    expect(codesMatch(hashCode("a@x.com", c), hashCode("a@x.com", c === "000000" ? "000001" : "000000"))).toBe(false);
  });
  it("modpas omwen 8 karaktè", () => {
    expect(passwordProblem("court")).not.toBeNull();
    expect(passwordProblem("12345678")).toBeNull();
  });
});
