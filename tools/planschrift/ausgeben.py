"""Gewichte des trainierten Netzes als web/js/planschrift.js ablegen (ganze Zahlen −127…127 je Ausgang, base64)"""
import sys, base64, json, numpy as np, torch
from lernen import netz
M = netz(); M.load_state_dict(torch.load(sys.argv[1])); M.eval(); L = list(M); aufbau, b = [], bytearray()
def ganz(w):   # w (n, aus) → Teiler je Ausgang, Int8
    s = np.abs(w).max(0) / 127; s[s == 0] = 1; b.extend(s.astype("<f4").tobytes()); b.extend(np.round(w / s).astype(np.int8).tobytes())
n1 = lambda t: t.detach().numpy()
def falt(k, bn):
    f = n1(bn.weight) / np.sqrt(n1(bn.running_var) + bn.eps); return f, n1(bn.bias) - n1(bn.running_mean) * f
i = 0
while i < len(L):
    l = L[i]
    if isinstance(l, torch.nn.MaxPool2d): k = l.kernel_size; k = (k, k) if isinstance(k, int) else k; aufbau.append(["p", *k]); i += 1; continue
    if isinstance(l, torch.nn.Conv2d):
        w = n1(l.weight).transpose(2, 3, 1, 0); kh, kw, e, a = w.shape
        if i + 1 < len(L) and isinstance(L[i + 1], torch.nn.BatchNorm2d): f, v = falt(l, L[i + 1]); w = w * f; i += 3
        else: v = n1(l.bias); i += 1
        aufbau.append(["c", kh, kw, e, a]); ganz(w.reshape(-1, a)); b.extend(v.astype("<f4").tobytes()); continue
    d, p, bn = l[0], l[1], l[2]; kh, kw = d.kernel_size; e, a = d.in_channels, p.out_channels; f, v = falt(p, bn)
    aufbau.append(["z" if (kh, kw) == (3, 1) else "s", kh, kw, e, a]); ganz(n1(d.weight).transpose(2, 3, 1, 0).reshape(kh * kw, e)); ganz(n1(p.weight).transpose(2, 3, 1, 0).reshape(e, a) * f); b.extend(v.astype("<f4").tobytes()); i += 1
open(sys.argv[2], "w").write("// BMA Servicebuch – Gewichte der Schrifterkennung für Pläne (planlesen.js). Erzeugt mit tools/planschrift/ausgeben.py aus erfundenen Beschriftungen; nicht von Hand ändern.\nexport const NETZ = " + json.dumps({"aufbau": aufbau, "werte": base64.b64encode(bytes(b)).decode()}, separators=(",", ":")) + ";\n")
print(len(b))
