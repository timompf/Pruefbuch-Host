// BMA Servicebuch – Wartungsvertrag (1.6.0, Spec 4.6): reine Regeln ohne Abhängigkeiten, gemeinsam für fach.js, kundenplan.js und importaenderungen.js
// gekündigt = „Kein Wartungsvertrag“ (mit oder ohne Vermerk a.gekuendigt); Kunden werden nie gekündigt
export const OHNE_VERTRAG = 'Kein Wartungsvertrag';
/** Anlage mit Vertrag: Vertrag nicht „Kein Wartungsvertrag“ und nicht ehemalig; ein leerer Vertrag zählt als „mit Vertrag“ */
export const mitVertrag = a => !!a && !a.ehemalig && a.vertrag !== OHNE_VERTRAG;
