#!/usr/bin/env python3
"""
Builds src/lib/data/legacy-redirects.json: old hecten.com URLs -> storefront URLs.

    MEDUSA_BACKEND_URL=https://... MEDUSA_PUBLISHABLE_KEY=pk_... \
      python3 scripts/build-hecten-redirects.py

Sources: hecten.com's sitemaps (pages, products, categories), its WP REST
API (every published product, as the sitemaps are stale), each hecten
product page (its SKU), and the storefront backend (products with metadata.sku
and translated handles; categories with translated handles). Localized paths
come from src/i18n/routing.ts.

Rules:
- Products: old URL -> SKU -> Medusa product -> /<locale>/<products path>/<handle>
  (translated handle, else the base one). URLs hecten itself redirects to are
  added in their own locale. Pages dead on hecten go to their category, else
  the products page.
- Extra hecten locales fold into ours (fr-be/fr-ca/fr-ch -> fr-fr, en-* -> en-us,
  de-at/de-ch -> de-de, es-mx/es-ve -> es-es, nl-be -> nl-nl, pt-br -> pt-pt).
- Categories keep hecten's slugs: French gains its /fr-fr prefix; vanity
  sub-categories (top level on hecten) move under vanity.
- Pages: hecten slugs -> storefront routes.
- Never "/" (the storefront detects the language), never an old path equal to
  a storefront URL, never a redirect to a redirect.
"""
import concurrent.futures as cf, json, os, re, time, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BACKEND = os.environ["MEDUSA_BACKEND_URL"].rstrip("/")
PK = os.environ["MEDUSA_PUBLISHABLE_KEY"]

def http(url, headers=None, tries=3):
    for i in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", **(headers or {})}), timeout=90) as r:
                return r.read().decode("utf-8", "ignore"), r.geturl(), 200
        except Exception as e:
            if getattr(e, "code", None) == 404: return None, url, 404
            time.sleep(3)
    return None, url, None

def store(path, **params):
    body, _, _ = http(f"{BACKEND}{path}?{urllib.parse.urlencode(params)}", {"x-publishable-api-key": PK})
    return json.loads(body)

# --- hecten sitemaps
sm = {}
for name in ["page-sitemap", "product-sitemap1", "product-sitemap2", "product-sitemap3", "product_cat-sitemap"]:
    xml, _, _ = http(f"https://www.hecten.com/{name}.xml")
    sm[name] = [u for u in re.findall(r"<loc>(https://www\.hecten\.com[^<]*)</loc>", xml or "") if "/wp-content/" not in u]

# hecten's sitemaps are stale (live products missing, deleted ones listed), so
# also take every published product URL, all languages, from the WP REST API.
api_products, n = [], 1
while True:
    body, _, status = http(f"https://www.hecten.com/wp-json/wp/v2/product?per_page=100&page={n}&_fields=link")
    batch = json.loads(body) if status == 200 and body else []
    if not batch: break
    api_products += [x["link"] for x in batch if x.get("link", "").startswith("https://www.hecten.com/")]
    n += 1
assert api_products, "WP REST API returned no products"
listed = set(sm["product-sitemap1"] + sm["product-sitemap2"] + sm["product-sitemap3"])
sm["product-api"] = [u for u in dict.fromkeys(api_products) if u not in listed]
print(len(api_products), "products from the WP REST API,", len(sm["product-api"]), "not in the sitemaps")

# --- hecten product pages: SKU per URL
def page(u):
    s, final, status = http(u)
    if status != 200: return u, {"status": status}
    sku = re.search(r'"sku":"([^"]+)"', s)
    return u, {"status": 200, "final": final, "sku": sku.group(1) if sku else None}
with cf.ThreadPoolExecutor(6) as ex:
    pages = dict(ex.map(page, [u for n in ["product-sitemap1", "product-sitemap2", "product-sitemap3", "product-api"] for u in sm[n]]))
# Only a 404 means "gone on hecten". Anything else (403 rate limit, timeout)
# would wrongly send a live product to its category: retry, else stop.
for u in [u for u, v in pages.items() if v["status"] not in (200, 404)]:
    time.sleep(5); pages[u] = page(u)[1]
failed = [u for u, v in pages.items() if v["status"] not in (200, 404)]
if failed:
    raise SystemExit(f"{len(failed)} hecten pages could not be fetched (blocked?), nothing written:\n" + "\n".join(failed[:20]))

# --- storefront data
prods, off = [], 0
while True:
    d = store("/store/products", fields="id,handle,metadata,*custom_translation", limit=100, offset=off)
    for p in d["products"]:
        ct = p.get("custom_translation") or {}
        prods.append({"handle": p["handle"], "sku": (p.get("metadata") or {}).get("sku"),
                      "handles": {k: v.get("handle") for k, v in ct.items() if v.get("handle")}})
    off += 100
    if off >= d["count"]: break
cats = [{"id": c["id"], "handle": c["handle"], "parent": c["parent_category_id"],
         "handles": {k: v.get("handle") for k, v in (c.get("custom_translation") or {}).items() if v.get("handle")}}
        for c in store("/store/product-categories", fields="id,handle,parent_category_id,*custom_translation", limit=200)["product_categories"]]

routing = open(os.path.join(ROOT, "src/i18n/routing.ts")).read()
routes = {}
for k in ["/products", "/products/[handle]", "/cart", "/checkout", "/account", "/account/wishlist", "/customer-service",
          "/track-my-order", "/privacy-policy", "/legal-notice", "/general-terms-of-sale", "/terms-of-delivery", "/return-and-refund"]:
    m = re.search(r'\n  "' + re.escape(k) + r'": (\{.*?\n  \}|"[^"]*")', routing, re.S)
    v = m.group(1)
    routes[k] = dict(re.findall(r'"([a-z]{2}-[a-z]{2})": "([^"]*)"', v)) if v.startswith("{") else v.strip('"')
import collections
H='https://www.hecten.com'
L8=['fr-fr','en-us','es-es','de-de','it-it','nl-nl','pt-pt','sv-se']
NORM={'fr':'fr-fr','fr-be':'fr-fr','fr-ca':'fr-fr','fr-ch':'fr-fr','de-at':'de-de','de-ch':'de-de','en-gb':'en-us','en-au':'en-us','en-ca':'en-us','en-ie':'en-us','es-mx':'es-es','es-ve':'es-es','nl-be':'nl-nl','pt-br':'pt-pt'}
TKEY={'en-us':'en-US','es-es':'es-ES','de-de':'de-DE','it-it':'it-IT','nl-nl':'nl-NL','pt-pt':'pt-PT','sv-se':'sv-SE'}
bysku={p['sku']:p for p in prods}
byid={c['id']:c for c in cats}


def split(url):
    p=url.replace(H,'').split('?')[0]
    m=re.match(r'^/([a-z]{2}-[a-z]{2})(/.*)?$',p)
    loc=m.group(1) if m else 'fr'; rest=(m.group(2) or '/') if m else p
    return loc, NORM.get(loc,loc), rest
def key(url):
    p=url.replace(H,'').split('?')[0]
    return p.rstrip('/') or '/'
def r(route,loc): v=routes[route]; return v if isinstance(v,str) else v[loc]

def product_url(p,loc):
    h=(p['handles'].get(TKEY[loc]) if loc in TKEY else None) or p['handle']
    return f"/{loc}{r('/products/[handle]',loc).replace('[handle]',h)}"
def cat_segs(c,loc):
    segs=[]
    while c:
        segs.insert(0,(c['handles'].get(loc[:2]+'-'+loc[3:].upper()) or c['handle'])); c=byid.get(c['parent'])
    return segs
def cat_new(c,loc): return f"/{loc}/"+'/'.join(cat_segs(c,loc))
def cat_old(c,loc):
    segs=cat_segs(c,loc)
    parent=byid.get(c['parent'])
    if parent and parent['handle']=='vanity': segs=segs[-1:]   # hecten: vanity children are top level
    return ('' if loc=='fr-fr' else f'/{loc}')+'/'+'/'.join(segs)

out={}; why=collections.Counter(); unmatched=[]
def add(old,new,kind):
    old=old.rstrip('/') or '/'
    if old==new.rstrip('/'): why['same:'+kind]+=1; return
    if old in out and out[old]!=new: why['conflict']+=1; print('CONFLICT',old,out[old],new); return
    out[old]=new; why[kind]+=1

# 1. categories (the 32 in hecten's sitemap), all 8 locales
fr_paths={key(u) for u in sm['product_cat-sitemap']}
hecten_cats=[c for c in cats if cat_old(c,'fr-fr') in fr_paths]
for loc in L8:
    for c in hecten_cats: add(cat_old(c,loc),cat_new(c,loc),'category')

# 2. products by SKU (sitemap URLs first; URLs hecten redirects to come after,
#    in their own locale, and never override a sitemap entry)
finals=[]
for url,v in pages.items():
    loc,tl,rest=split(url)
    if v['status']==200 and v.get('sku') in bysku:
        add(key(url),product_url(bysku[v['sku']],tl),'product')
        if v.get('final') and key(v['final'])!=key(url):
            finals.append((v['final'],bysku[v['sku']]))
    elif v['status']==200:
        unmatched.append((url,v.get('sku')))
    else:
        # dead on hecten too: deepest matching category of this locale, else the products page
        segs=[s for s in rest.split('/') if s]; target=None
        for c in sorted(cats,key=lambda c:-len(cat_segs(c,tl))):
            cs=cat_segs(c,tl)
            if segs[:len(cs)]==cs: target=cat_new(c,tl); break
        add(key(url), target or f"/{tl}{r('/products',tl)}", 'dead-product')

for final,p in finals:
    floc=split(final)[1]
    if key(final) not in out: add(key(final),product_url(p,floc),'product-final')

# 3. pages
HP={  # hecten slug per locale -> storefront route
 '/products':{'fr-fr':'/produits','en-us':'/products','es-es':'/productos','de-de':'/produkte','it-it':'/prodotti','nl-nl':'/producten','pt-pt':'/produtos','sv-se':'/produkter'},
 '/cart':{'fr-fr':'/panier','en-us':'/cart','es-es':'/carrito','de-de':'/einkaufswagen','it-it':'/carrello','nl-nl':'/winkelmandje','pt-pt':'/cesto','sv-se':'/varukorg'},
 '/checkout':{'fr-fr':'/paiement','en-us':'/checkout','es-es':'/pago','de-de':'/kasse','it-it':'/cassa','nl-nl':'/afrekenen','pt-pt':'/pagamento','sv-se':'/betalning'},
 '/account':{'fr-fr':'/mon-compte','en-us':'/my-account','es-es':'/mi-cuenta','de-de':'/mein-account','it-it':'/il-mio-account','nl-nl':'/mijn-account','pt-pt':'/minha-conta','sv-se':'/mitt-konto'},
 '/account/wishlist':{'fr-fr':'/wishlist','en-us':'/wishlist','es-es':'/lista-de-deseos','de-de':'/wunschliste','it-it':'/lista-dei-desideri','nl-nl':'/verlanglijstje','pt-pt':'/lista-de-desejos','sv-se':'/onskelista'},
 '/customer-service':{'fr-fr':'/service-client','en-us':'/customer-service','es-es':'/atencion-al-cliente','de-de':'/kundenservice','it-it':'/servizio-clienti','nl-nl':'/klantenservice','pt-pt':'/servico-ao-cliente','sv-se':'/kundservice'},
 '/track-my-order':{'fr-fr':'/suivi-commande','en-us':'/order-tracking','es-es':'/seguimiento-de-pedidos','de-de':'/auftragsverfolgung','it-it':'/tracciabilita-dell-ordine','nl-nl':'/bestelling-volgen','pt-pt':'/seguimento-da-encomenda','sv-se':'/ordersparning'},
}
for route in ['/privacy-policy','/legal-notice','/general-terms-of-sale','/terms-of-delivery','/return-and-refund']:
    HP[route]=routes[route]   # same slugs as hecten
for route,slugs in HP.items():
    for loc in L8:
        old=('' if loc=='fr-fr' else f'/{loc}')+slugs[loc]
        add(old,f"/{loc}{r(route,loc)}",'page')

print(len(out),'redirects', dict(why)); print('unmatched SKUs:',unmatched)

out.pop("/", None)
valid = set()
for loc in L8:
    valid |= {cat_new(c, loc) for c in cats} | {product_url(p, loc) for p in prods} | {f"/{loc}"}
    for route, v in routes.items():
        valid.add(f"/{loc}{v}" if isinstance(v, str) else f"/{loc}{v[loc]}")
assert not [k for k in out if k in valid], "an old path equals a storefront URL"
assert not [v for v in out.values() if v in out], "redirect chain"
dest = os.path.join(ROOT, "src/lib/data/legacy-redirects.json")
json.dump(dict(sorted(out.items())), open(dest, "w"), ensure_ascii=False, indent=0)
print(f"wrote {len(out)} redirects to {dest}")
