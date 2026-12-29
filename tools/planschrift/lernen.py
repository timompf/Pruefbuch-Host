"""Schrifterkennung für Pläne trainieren (nur Entwicklungswerkzeug; PyTorch)"""
import sys, os, time, re, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
Z = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜ/.-:~"
class S(nn.Sequential):
    def __init__(s, e, a, k, pad): super().__init__(nn.Conv2d(e, e, k, padding=pad, groups=e, bias=False), nn.Conv2d(e, a, 1, bias=False), nn.BatchNorm2d(a), nn.ReLU(True))
def netz(): return nn.Sequential(nn.Conv2d(1, 16, 3, padding=1, bias=False), nn.BatchNorm2d(16), nn.ReLU(True), nn.MaxPool2d(2), S(16, 48, 3, 1), nn.MaxPool2d((2, 1)), S(48, 96, 3, 1), S(96, 96, 3, 1), nn.MaxPool2d((2, 1)), S(96, 128, 3, 1), S(128, 128, (3, 1), 0), S(128, 128, (1, 7), (0, 3)), S(128, 128, (1, 7), (0, 3)), nn.Conv2d(128, len(Z) + 1, 1))
def text(o):
    R = []
    for r in o.argmax(1)[:, 0].tolist():
        t, v = [], 0
        for c in r:
            if c and c != v: t.append(Z[c - 1])
            v = c
        R.append("".join(t))
    return R
if __name__ == "__main__":
    aus, minuten, lr0 = sys.argv[1], float(sys.argv[2]), float(sys.argv[3]); M = netz()
    if len(sys.argv) > 4: M.load_state_dict(torch.load(sys.argv[4]))
    M = M.to(memory_format=torch.channels_last); fs = sorted(f for f in os.listdir(".") if re.match(r"lern\d+\.npz", f)); L = [np.load(f) for f in fs]
    X = np.concatenate([l["X"] for l in L]); Y = np.concatenate([l["Y"] for l in L]).astype(np.int64); T = np.load("test.npz"); w = ["".join(Z[c - 1] for c in r if c) for r in T["Y"]]
    print(X.shape, sum(p.numel() for p in M.parameters()), flush=True); op = torch.optim.AdamW(M.parameters(), lr=lr0, weight_decay=1e-3)
    t0 = time.time(); n = 0; s = 0; ende = minuten * 60; BS = 128; perm = np.random.permutation(len(X)); i = 0
    while (a := (time.time() - t0) / ende) < 1:
        if i + BS > len(X): perm = np.random.permutation(len(X)); i = 0
        ix = perm[i:i + BS]; i += BS
        for g in op.param_groups: g["lr"] = lr0 * min(1, (n + 1) / 200) * (.5 * (1 + np.cos(np.pi * a)) + .01)
        x = (torch.from_numpy(X[ix]).float() / 31)[:, None].to(memory_format=torch.channels_last); y = torch.from_numpy(Y[ix]); le = (y > 0).sum(1)
        o = M(x)[:, :, 0].permute(2, 0, 1).log_softmax(-1); l = F.ctc_loss(o, y, torch.full((BS,), o.shape[0]), le, zero_infinity=True)
        op.zero_grad(); l.backward(); nn.utils.clip_grad_norm_(M.parameters(), 5); op.step(); s += l.item(); n += 1
        if n % 500 == 0:
            M.eval()
            with torch.no_grad(): g = sum((text(M((torch.from_numpy(T["X"][q:q + 500]).float() / 31)[:, None])) for q in range(0, 2000, 500)), [])
            M.train(); print(n, round(time.time() - t0), "verlust %.3f" % (s / 500), "genau %.4f" % np.mean([a == b for a, b in zip(g, w)]), flush=True); s = 0; torch.save(M.state_dict(), aus)
    torch.save(M.state_dict(), aus); print("fertig", n)
