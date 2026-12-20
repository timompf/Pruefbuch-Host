// BMA Servicebuch – QR-Anlagenkennung als reine Logik (ohne Imports, Test: tests/anlagenkennung_test.mjs).
// Der QR-Code auf dem Anlagenschild enthält seit 1.18.x nur die Kennung (16 Zeichen A–Z, 2–7), keinen Link:
// Das Programm sucht die Anlage intern über die Kennung. Ältere Schilder (Link „…#/qr/KENNUNG“, „BMASB:…“, Service Assistant) bleiben lesbar.
export const istKennung = k => /^[A-Z2-7]{16}$/.test(k || '');
/** Inhalt des QR-Codes einer Anlage: nur die Kennung */
export const qrInhalt = k => String(k || '');
/** Kennung einer Anlage aus einem gescannten Text: reine Kennung, „BMASB:…“, Adresse „…#/qr/KENNUNG“ oder „serviceassistant://a/KENNUNG“.
 *  Der Vorsatz wird abgetrennt, bevor die Kennung gesucht wird („SERVICEASSISTANT“ hat selbst 16 passende Zeichen). */
export function kennungAus(text) {
  const t = String(text || '').trim().replace(/^[a-z][a-z0-9+.-]*:\/\/.*[/#]/i, '').replace(/^BMASB:/i, '').toUpperCase();
  return istKennung(t) ? t : (t.match(/(?:^|[^A-Z2-7])([A-Z2-7]{16})(?:$|[^A-Z2-7])/)?.[1] || '');
}
