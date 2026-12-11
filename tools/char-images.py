# One-off: look up a picture for each character on Wikipedia and print the CHARS line for index.html.
# Run: python -I tools/char-images.py
import json, time, urllib.parse, urllib.request

# id, display name, Wikipedia articles to try in order
CHARS = [
    ("ironman", "Iron Man", ["Tony Stark (Marvel Cinematic Universe)", "Iron Man"]),
    ("cap", "Captain America", ["Steve Rogers (Marvel Cinematic Universe)", "Captain America"]),
    ("thor", "Thor", ["Thor (Marvel Cinematic Universe)", "Thor (Marvel Comics)"]),
    ("hulk", "Hulk", ["Bruce Banner (Marvel Cinematic Universe)", "Hulk"]),
    ("widow", "Black Widow", ["Natasha Romanoff (Marvel Cinematic Universe)", "Black Widow (Natasha Romanova)"]),
    ("hawkeye", "Hawkeye", ["Clint Barton (Marvel Cinematic Universe)", "Clint Barton"]),
    ("spidey", "Spider-Man", ["Peter Parker (Marvel Cinematic Universe)", "Spider-Man"]),
    ("panther", "Black Panther", ["T'Challa (Marvel Cinematic Universe)", "Black Panther (character)"]),
    ("strange", "Doctor Strange", ["Stephen Strange (Marvel Cinematic Universe)", "Doctor Strange"]),
    ("wanda", "Scarlet Witch", ["Wanda Maximoff (Marvel Cinematic Universe)", "Scarlet Witch"]),
    ("vision", "Vision", ["Vision (Marvel Cinematic Universe)", "Vision (Marvel Comics)"]),
    ("marvel", "Captain Marvel", ["Carol Danvers (Marvel Cinematic Universe)", "Carol Danvers"]),
    ("antman", "Ant-Man", ["Scott Lang (Marvel Cinematic Universe)", "Scott Lang"]),
    ("wasp", "Wasp", ["Hope van Dyne (Marvel Cinematic Universe)", "Hope van Dyne"]),
    ("falcon", "Falcon", ["Sam Wilson (Marvel Cinematic Universe)", "Sam Wilson (character)"]),
    ("bucky", "Winter Soldier", ["Bucky Barnes (Marvel Cinematic Universe)", "Bucky Barnes"]),
    ("starlord", "Star-Lord", ["Peter Quill (Marvel Cinematic Universe)", "Star-Lord"]),
    ("gamora", "Gamora", ["Gamora (Marvel Cinematic Universe)", "Gamora"]),
    ("groot", "Groot", ["Groot (Marvel Cinematic Universe)", "Groot"]),
    ("rocket", "Rocket", ["Rocket (Marvel Cinematic Universe)", "Rocket Raccoon"]),
    ("loki", "Loki", ["Loki (Marvel Cinematic Universe)", "Loki (Marvel Comics)"]),
    ("thanos", "Thanos", ["Thanos (Marvel Cinematic Universe)", "Thanos"]),
    ("deadpool", "Deadpool", ["Deadpool (film character)", "Deadpool"]),
    ("wolverine", "Wolverine", ["Wolverine (film character)", "Wolverine (character)"]),
    ("shangchi", "Shang-Chi", ["Shang-Chi (Marvel Cinematic Universe)", "Shang-Chi"]),
    ("msmarvel", "Ms. Marvel", ["Kamala Khan (Marvel Cinematic Universe)", "Kamala Khan"]),
    ("moonknight", "Moon Knight", ["Marc Spector (Marvel Cinematic Universe)", "Moon Knight"]),
    ("fury", "Nick Fury", ["Nick Fury (Marvel Cinematic Universe)", "Nick Fury"]),
    ("doom", "Doctor Doom", ["Doctor Doom (Marvel Cinematic Universe)", "Doctor Doom"]),
]
UA = {"User-Agent": "watchlist-avatar-lookup/1.0"}

def images(titles):
    """One request for many titles: {asked title: image url}."""
    q = urllib.parse.urlencode({"action": "query", "format": "json", "redirects": 1, "prop": "pageimages",
                                "piprop": "thumbnail|name", "pithumbsize": 300, "pilicense": "any", "titles": "|".join(titles)})
    r = json.load(urllib.request.urlopen(urllib.request.Request("https://en.wikipedia.org/w/api.php?" + q, headers=UA), timeout=30))["query"]
    hop = {n["from"]: n["to"] for n in r.get("normalized", []) + r.get("redirects", [])}
    pages = {pg["title"]: pg.get("thumbnail", {}).get("source", "").split("?")[0] for pg in r["pages"].values()}
    out = {}
    for t in titles:
        t2 = hop.get(t, t); t2 = hop.get(t2, t2)
        out[t] = pages.get(t2) or None
    return out

found = {}
for attempt in range(2):  # first choices, then fallbacks
    ask = [c[2][attempt] for c in CHARS if c[0] not in found and len(c[2]) > attempt]
    if not ask:
        break
    res = images(ask)
    for cid, name, titles in CHARS:
        if cid not in found and len(titles) > attempt and res.get(titles[attempt]):
            found[cid] = (titles[attempt], res[titles[attempt]])
    time.sleep(2)

out = []
for cid, name, titles in CHARS:
    page, src = found.get(cid, (None, ""))
    print(f"# {cid}: {page} -> {src}")
    out.append([cid, name, src])
print("const CHARS=" + json.dumps(out, separators=(",", ":"), ensure_ascii=False) + ";")
