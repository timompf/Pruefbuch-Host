// BMA Servicebuch – gemeinsame Bildschirmgrenzen (21.12.2026). Rein, ohne Imports. Dieselben Grenzen stehen in web/app.css.
// „Handy“ ist auch ein quer gehaltenes Handy: breiter als 700 px, aber sehr niedrig. Dort gilt dieselbe einspaltige Ansicht wie hochkant.
const QUER = '(max-width:960px) and (max-height:480px)';
export const HANDY = `(max-width:700px),${QUER}`;
export const SCHMAL = `(max-width:820px),${QUER}`;
const passt = q => typeof matchMedia === 'function' && matchMedia(q).matches;
export const istHandy = () => passt(HANDY);
export const istSchmal = () => passt(SCHMAL);
