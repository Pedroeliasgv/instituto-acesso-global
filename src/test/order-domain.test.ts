import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateOrderAmounts, hasValidCpf, validateCheckoutDetails } from "../lib/order-domain.ts";

describe("order domain", () => {
  it("calculates totals in integer cents using the fixed product price", () => {
    assert.deepEqual(calculateOrderAmounts(2, 1_250), {
      quantity: 2,
      unitPriceCents: 6_990,
      shippingPriceCents: 1_250,
      subtotalCents: 13_980,
      totalCents: 15_230,
    });
  });

  it("rejects quantities outside the accepted range", () => {
    assert.throws(() => calculateOrderAmounts(0, 0), RangeError);
    assert.throws(() => calculateOrderAmounts(11, 0), RangeError);
    assert.throws(() => calculateOrderAmounts(1.5, 0), RangeError);
  });

  it("rejects non-integer or negative shipping prices", () => {
    assert.throws(() => calculateOrderAmounts(1, -1), RangeError);
    assert.throws(() => calculateOrderAmounts(1, 12.5), RangeError);
  });

  it("checks CPF digits rather than only the digit count", () => {
    assert.equal(hasValidCpf("529.982.247-25"), true);
    assert.equal(hasValidCpf("529.982.247-24"), false);
    assert.equal(hasValidCpf("111.111.111-11"), false);
  });

  it("accepts complete checkout details with a valid CPF and delivery choice", () => {
    assert.equal(validateCheckoutDetails({
      customerName: "Ana Silva",
      customerEmail: "ana@example.com",
      customerPhone: "11987654321",
      customerCpf: "52998224725",
      zipCode: "06414025",
      street: "Rua das Flores",
      number: "10",
      neighborhood: "Centro",
      city: "Barueri",
      state: "SP",
      loadingZipCode: false,
      hasShippingOption: true,
    }), null);
  });

  it("reports the first incomplete checkout field clearly", () => {
    const base = {
      customerName: "Ana Silva",
      customerEmail: "ana@example.com",
      customerPhone: "11987654321",
      customerCpf: "52998224725",
      zipCode: "06414025",
      street: "Rua das Flores",
      number: "10",
      neighborhood: "Centro",
      city: "Barueri",
      state: "SP",
      loadingZipCode: false,
      hasShippingOption: true,
    };

    assert.match(validateCheckoutDetails({ ...base, customerEmail: "invalid" }), /e-mail válido/);
    assert.match(validateCheckoutDetails({ ...base, customerPhone: "1234" }), /telefone válido/);
    assert.match(validateCheckoutDetails({ ...base, customerCpf: "52998224724" }), /CPF válido/);
    assert.match(validateCheckoutDetails({ ...base, zipCode: "123" }), /CEP válido/);
    assert.match(validateCheckoutDetails({ ...base, loadingZipCode: true }), /Aguarde/);
    assert.match(validateCheckoutDetails({ ...base, state: "X" }), /endereço/);
    assert.match(validateCheckoutDetails({ ...base, hasShippingOption: false }), /entrega/);
  });
});
