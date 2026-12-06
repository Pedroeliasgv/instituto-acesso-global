export const PRODUCT_UNIT_PRICE_CENTS = 6_990;
export const MAX_ORDER_QUANTITY = 10;

export type OrderAmounts = {
  quantity: number;
  unitPriceCents: number;
  shippingPriceCents: number;
  subtotalCents: number;
  totalCents: number;
};

export type CheckoutDetails = {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCpf: string;
  zipCode: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  loadingZipCode: boolean;
  hasShippingOption: boolean;
};

export function validateCheckoutDetails(details: CheckoutDetails): string | null {
  if (!details.customerName.trim() || !details.customerEmail.trim() || !details.customerPhone.trim()) {
    return "Preencha seu nome, e-mail e telefone.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(details.customerEmail.trim())) {
    return "Digite um e-mail válido.";
  }
  const phoneDigits = details.customerPhone.replace(/\D/g, "");
  if (phoneDigits.length < 10 || phoneDigits.length > 13) {
    return "Digite um telefone válido com DDD.";
  }
  if (!hasValidCpf(details.customerCpf)) {
    return "Digite um CPF válido com 11 números.";
  }
  if (details.zipCode.replace(/\D/g, "").length !== 8) {
    return "Digite um CEP válido.";
  }
  if (details.loadingZipCode) {
    return "Aguarde a consulta do endereço terminar.";
  }
  if (!details.street.trim() || !details.number.trim() || !details.neighborhood.trim() || !details.city.trim() || !/^[A-Za-z]{2}$/.test(details.state.trim())) {
    return "Preencha todos os dados do endereço.";
  }
  if (!details.hasShippingOption) {
    return "Selecione uma opção de entrega.";
  }
  return null;
}

export function calculateOrderAmounts(
  quantity: number,
  shippingPriceCents: number,
): OrderAmounts {
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ORDER_QUANTITY) {
    throw new RangeError("A quantidade deve ser um número inteiro entre 1 e 10.");
  }
  if (!Number.isSafeInteger(shippingPriceCents) || shippingPriceCents < 0) {
    throw new RangeError("O valor do frete deve ser informado em centavos.");
  }

  const subtotalCents = quantity * PRODUCT_UNIT_PRICE_CENTS;
  return {
    quantity,
    unitPriceCents: PRODUCT_UNIT_PRICE_CENTS,
    shippingPriceCents,
    subtotalCents,
    totalCents: subtotalCents + shippingPriceCents,
  };
}

export function hasValidCpf(value: string): boolean {
  const cpf = value.replace(/\D/g, "");
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false;

  const digitAt = (length: number) => {
    const sum = cpf.slice(0, length).split("").reduce(
      (total, digit, index) => total + Number(digit) * (length + 1 - index),
      0,
    );
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  return digitAt(9) === Number(cpf[9]) && digitAt(10) === Number(cpf[10]);
}
