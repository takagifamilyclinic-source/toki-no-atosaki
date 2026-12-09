# 台本の直しを当てる道具。T=文の差し替え / A=その行のあとへ足す / D=その行を消す
import io, json
LF = chr(10); CRLF = chr(13) + chr(10)
_c = {}
def _load(p):
    if p not in _c: _c[p] = io.open(p, encoding="utf-8", newline="").read()
    return _c[p]
def _q(t): return json.dumps(t, ensure_ascii=False)
def _span(s, text):
    k = _q(text)
    assert s.count(k) == 1, (s.count(k), text[:30])
    pos = s.index(k)
    a = s.rfind("[", 0, pos)
    b = s.index("]", pos + len(k)) + 1
    if s[b:b+1] == ",": b += 1
    return a, b
def T(p, old, new):
    s = _load(p); k = _q(old)
    assert s.count(k) == 1, (s.count(k), old[:30])
    _c[p] = s.replace(k, _q(new))
def A(p, anchor, lines):
    s = _load(p); a, b = _span(s, anchor)
    nl = CRLF if CRLF in s else LF
    ind = nl + " " * (a - (s.rfind(LF, 0, a) + 1))
    add = "".join(ind + '["say", ' + sp + ", " + _q(t) + "]," for sp, t in lines)
    _c[p] = s[:b] + add + s[b:]
def D(p, text):
    s = _load(p); a, b = _span(s, text)
    a0 = s.rfind(LF, 0, a) + 1
    if s[a0:a].strip() == "":
        e = s.find(LF, b)
        if s[b:e].strip() == "": a, b = a0, e + 1
    _c[p] = s[:a] + s[b:]
def save():
    for p, s in _c.items(): io.open(p, "w", encoding="utf-8", newline="").write(s)
    print("saved", len(_c))
