/** The digit that makes ten digits pass Luhn, as national IDs and Iqamas do. */
export function luhnDigit(nine: string): number {
  let sum = 0;
  for (let i = 0; i < nine.length; i++) {
    const value = Number(nine[i]) * (i % 2 === 0 ? 2 : 1);
    sum += value > 9 ? value - 9 : value;
  }
  return (10 - (sum % 10)) % 10;
}

/** An IBAN's two check digits (ISO 13616): S is 28, A is 10. */
export function ibanDigits(account: string): string {
  let remainder = 0;
  for (const digit of `${account}281000`) remainder = (remainder * 10 + Number(digit)) % 97;
  return String(98 - remainder).padStart(2, '0');
}

/** The last digit of a barcode (EAN-13), from the twelve before it. */
export function barcodeDigit(twelve: string): number {
  let sum = 0;
  for (let i = 0; i < twelve.length; i++) sum += Number(twelve[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}
