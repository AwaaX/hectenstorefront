#!/usr/bin/env python3
"""
Builds the CSS that product descriptions imported from hecten.com need:

  - src/lib/data/hecten-description-css.json  {sku: css} each product's own
    Spectra per-block CSS (.uagb-block-xxxx), inlined on its product page
  - src/styles/wp-blocks.scss  the generic WordPress core block + Spectra
    block CSS, plus hecten's theme alignment rules

Every selector is scoped under .wp-description.

    MEDUSA_BACKEND_URL=https://... MEDUSA_PUBLISHABLE_KEY=pk_... \
      python3 scripts/build-hecten-description-css.py

How: every storefront product whose description has Spectra blocks is matched
to its French hecten.com page through legacy-redirects.json (run
build-hecten-redirects.py first). That page and its LiteSpeed-combined CSS
are fetched (slowly, cached in scripts/.hecten-cache/) and the rules naming
the product's block ids are kept. A block id is reused across products with
different CSS, so the CSS is stored per product, not per block.
"""
import collections, hashlib, json, os, re, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, "scripts/.hecten-cache")
BACKEND = os.environ["MEDUSA_BACKEND_URL"].rstrip("/")
PK = os.environ["MEDUSA_PUBLISHABLE_KEY"]
SCOPE = ".wp-description"
os.makedirs(CACHE, exist_ok=True)


def http(url, headers=None):
    for i in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", **(headers or {})}), timeout=120) as r:
                return r.read().decode("utf-8", "ignore")
        except Exception as e:
            print("  retry", url, e); time.sleep(20)
    raise SystemExit(f"could not fetch {url} (hecten rate limit?), nothing written")


def cached(url, delay=3):
    path = os.path.join(CACHE, hashlib.md5(url.encode()).hexdigest())
    if not os.path.exists(path):
        open(path, "w").write(http(url)); time.sleep(delay)
    return open(path).read()


# ---- storefront products with Spectra descriptions -> hecten FR page
products, off = [], 0
while True:
    q = urllib.parse.urlencode({"fields": "id,handle,description,metadata,*custom_translation", "limit": 20, "offset": off})
    d = json.loads(http(f"{BACKEND}/store/products?{q}", {"x-publishable-api-key": PK}))
    products += d["products"]; off += 20
    if off >= d["count"]: break

legacy = json.load(open(os.path.join(ROOT, "src/lib/data/legacy-redirects.json")))
old_fr = {}
for k, v in legacy.items():   # French had no locale prefix on hecten
    if v.startswith("/fr-fr/produits/") and not re.match(r"^/[a-z]{2}-[a-z]{2}/", k):
        old_fr.setdefault(v.rsplit("/", 1)[1], k)

todo = []
for p in products:
    if "uagb-block-" not in (p.get("description") or ""): continue
    fr = ((p.get("custom_translation") or {}).get("fr-FR") or {}).get("handle") or p["handle"]
    old = old_fr.get(fr) or old_fr.get(p["handle"])
    sku = (p.get("metadata") or {}).get("sku")
    if not old or not sku: raise SystemExit(f"no hecten page / sku for {p['handle']}")
    todo.append((sku, p["description"], "https://www.hecten.com" + old + "/"))


# ---- CSS parsing
def parse(css, media=""):
    """(media, selector, body) for every style rule, recursing into @media."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    i, n = 0, len(css)
    while i < n:
        j = css.find("{", i)
        if j < 0: break
        head = css[i:j].strip()
        depth, k = 1, j + 1
        while k < n and depth:
            depth += {"{": 1, "}": -1}.get(css[k], 0); k += 1
        body = css[j + 1:k - 1]
        if head.startswith("@media"): yield from parse(body, head)
        elif not head.startswith("@"): yield media, re.sub(r"^(@[^;]*;\s*)+", "", head), body.strip()
        i = k


def split_selectors(sel):
    out, depth, cur = [], 0, ""
    for ch in sel:
        depth += {"(": 1, ")": -1}.get(ch, 0)
        if ch == "," and depth == 0: out.append(cur.strip()); cur = ""
        else: cur += ch
    out.append(cur.strip())
    return [s for s in out if s]


# Parts of Spectra / WordPress that descriptions don't use, theme and footer copies
DROP = re.compile(r"gallery|lightbox|#dmfl|\.ast-|\.nv-|editor|text-columns|position__sticky|video-wrap|layout-overlay|"
                  r"effect-(zoomin|slide|grayscale|blur)|loop-container|components-placeholder|link-overlay|blockquote|"
                  r"spectra-pro|is-style-|__shape|img\.(hide|show)|::-webkit|has-custom-border|\[style\*=border-radius\]")
THEME = re.compile(r"^(\.woocommerce-Tabs-panel|\.woocommerce-tabs|div\.product)\s+")
GENERIC = re.compile(r"wp-block-uagb-(container|advanced-heading|image)|uagb-is-root-container|"
                     r"wp-block-(columns|column|image|heading|list)\b|uagb-heading-text|uagb-desc-text")
BLOCK = re.compile(r"uagb-block-[0-9a-f]{8}")
# hecten's theme alignment rules: after the block CSS there, they change the
# image blocks' display and spacing (e.g. 2.5em right of alignleft)
THEME_ALIGN = [("", ".aligncenter", "clear:both"),
               ("", ".alignleft,.alignright", "display:inline;margin-top:5px"),
               ("", ".alignleft", "float:left;margin-right:2.5em"),
               ("", ".aligncenter", "display:block;clear:both;margin:0 auto")]


def scope(sel):
    s = re.sub(r"^(body|:root)\s+", "", sel)
    return f"{SCOPE} {THEME.sub('', s)}"


def emit(rules):
    out, cur_media, buf = [], None, []
    def flush():
        if buf: out.append(cur_media + "{" + "".join(buf) + "}") if cur_media else out.extend(buf)
    for m, s, b in rules:
        # :not(...) lists name unrelated blocks: don't let them trigger DROP
        parts = [scope(p) for p in split_selectors(s) if not DROP.search(re.sub(r":not\([^()]*\)", "", p))]
        if not parts or not b.strip(): continue
        if m != cur_media: flush(); buf = []; cur_media = m
        buf.append(",".join(parts) + "{" + b.strip().rstrip(";") + "}")
    flush()
    return "\n".join(out)


# ---- per product
per_sku, generic = {}, collections.OrderedDict()
for sku, description, url in todo:
    html = cached(url)
    css = [cached(h) for h in re.findall(r'href="(https://www\.hecten\.com/wp-content/litespeed/css/[^"]+\.css[^"]*)"', html)]
    css += re.findall(r"<style[^>]*>(.*?)</style>", html, re.S)
    rules = list(dict.fromkeys(parse("\n".join(css))))
    ids = set(BLOCK.findall(description))
    mine = []
    for m, s, b in rules:
        parts = [p for p in split_selectors(s) if BLOCK.search(p) and set(BLOCK.findall(p)) <= ids]
        if parts: mine.append((m, ",".join(parts), b))
    per_sku[sku] = emit(mine)
    for r in rules:
        if GENERIC.search(r[1]) and "uagb-block-" not in r[1] and not r[1].startswith("#dmfl"):
            generic[r] = 1
    print("ok", sku, len(per_sku[sku]), "bytes")

json.dump(per_sku, open(os.path.join(ROOT, "src/lib/data/hecten-description-css.json"), "w"), ensure_ascii=False, indent=0, sort_keys=True)
head = """/* GENERATED by scripts/build-hecten-description-css.py from hecten.com's
   stylesheets: the WordPress core block and Spectra (UAGB) block CSS that
   product descriptions imported from hecten.com rely on, scoped under
   .wp-description. Each product's own per-block Spectra CSS (.uagb-block-xxxx)
   is in src/lib/data/hecten-description-css.json and is inlined on its page.
   Theme, footer, gallery and editor-only rules were left out. */
"""
open(os.path.join(ROOT, "src/styles/wp-blocks.scss"), "w").write(
    head + emit(list(generic) + THEME_ALIGN).replace("}", "}\n").replace("\n\n", "\n") + "\n")
print(len(per_sku), "products,", len(generic), "generic rules")
