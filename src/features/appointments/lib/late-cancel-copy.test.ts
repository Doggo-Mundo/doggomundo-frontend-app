import { describe, expect, it } from "vitest";
import { lateCancelCopy } from "./late-cancel-copy";

describe("lateCancelCopy", () => {
  it("charges the card when nothing is covered", () => {
    const copy = lateCancelCopy([{ price_snapshot: "450.00", use_entitlement: false }], 12);
    expect(copy.banner).toContain("cargo de $450");
    expect(copy.banner).not.toContain("membresía");
    expect(copy.confirmLabel).toBe("Acepto el cargo y cancelo");
  });

  it("only consumes the membership credit when fully covered", () => {
    const copy = lateCancelCopy([{ price_snapshot: "450.00", use_entitlement: true }], 12);
    expect(copy.banner).toContain("crédito de tu membresía");
    expect(copy.banner).toContain("no se cobra a tu tarjeta");
    expect(copy.description).not.toContain("cargo");
    expect(copy.title).toBe("Cancelación tardía");
    expect(copy.confirmLabel).toBe("Acepto y cancelo");
    expect(copy.toast).toContain("crédito");
  });

  it("mentions credit plus the uncovered remainder", () => {
    const copy = lateCancelCopy(
      [
        { price_snapshot: "450.00", use_entitlement: true },
        { price_snapshot: "120.00", use_entitlement: false },
      ],
      12,
    );
    expect(copy.banner).toContain("crédito de tu membresía");
    expect(copy.banner).toContain("$120");
    expect(copy.banner).not.toContain("$450");
  });

  it("omits the amount when there is no price", () => {
    const copy = lateCancelCopy([{ price_snapshot: null }], 12);
    expect(copy.banner).toContain("genera un cargo por cancelación tardía");
  });
});
