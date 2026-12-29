// BMA Servicebuch – Hintergrundprozess: Beschriftungen eines Planbilds lesen (planlesen.js), damit die Oberfläche dabei bedienbar bleibt.
import { seiteLesen, netzLaden } from './planlesen.js';
import { NETZ } from './planschrift.js';
let netz = null;
self.onmessage = e => {
  try { netz = netz || netzLaden(NETZ); const { px, b, h } = e.data, t = seiteLesen({ px: new Uint8ClampedArray(px), b, h }, netz, anteil => self.postMessage({ anteil })); self.postMessage({ t }); }
  catch (err) { self.postMessage({ fehler: err.message || String(err) }); }
};
