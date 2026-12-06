// BMA Servicebuch – Wartungsvertrag (1.6.0, Spec 4.6): reine Regeln ohne Abhängigkeiten, gemeinsam für fach.js, kundenplan.js, importaenderungen.js und klaerung.js
// gekündigt = „Kein Wartungsvertrag“ (mit oder ohne Vermerk a.gekuendigt); Kunden werden nie gekündigt
export const OHNE_VERTRAG = 'Kein Wartungsvertrag';
/** Anlage mit Vertrag: Vertrag nicht „Kein Wartungsvertrag“ und nicht ehemalig; ein leerer Vertrag zählt als „mit Vertrag“ */
export const mitVertrag = a => !!a && !a.ehemalig && a.vertrag !== OHNE_VERTRAG;
/** Kündigungsvermerk: wann, aus welcher Quelle, von wem, und der bisherige Stand (für eine spätere Reaktivierung) */
export const kuendigVermerk = (a, { datum = '', datei = '', von = '' } = {}) => ({ datum, datei, von, vorher: { vertrag: a.vertrag || '', soll: a.soll || [true, true, true, true], intervall: a.intervall ?? null, start: a.start ?? null } });
/** Felder einer Kündigung (Spec 4.6): Vertrag „Kein Wartungsvertrag“, Quartale aus, Vermerk mit bisherigem Stand */
export const kuendigung = (a, q = {}) => ({ vertrag: OHNE_VERTRAG, soll: [false, false, false, false], gekuendigt: kuendigVermerk(a, q) });
