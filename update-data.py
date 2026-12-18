#!/usr/bin/env python3
"""Fallback snapshot writer: pulls the newest HVO Kilauea notice and writes data.json."""
import json, re, html, pathlib, requests
from bs4 import BeautifulSoup

OUT = pathlib.Path(__file__).resolve().parent / "data.json"
r = requests.get("https://volcanoes.usgs.gov/hans-public/api/volcano/newestForVolcano/332010", timeout=30)
r.raise_for_status()
j = r.json()
items = j if isinstance(j, list) else [j]
n = sorted(items, key=lambda x: str(x.get("noticeId", "")))[-1]
sec = (n.get("noticeSections") or [{}])[0]
text = re.sub(r"\s+", " ", BeautifulSoup(n.get("noticeHtml") or sec.get("sectionHtml", ""), "html.parser").get_text(" "))
d = {"source": "USGS HANS", "noticeId": n.get("noticeId")}
def g(p, s=text):
    m = re.search(p, s, re.I); return m
if (m := g(r"Current Volcano Alert Level:\s*([A-Z]+)")): d["alertLevel"] = m[1].upper()
if (m := g(r"Aviation Color Code:\s*([A-Z]+)")): d["colorCode"] = m[1].upper()
if (m := g(r"([\d.]+)\s*microradians?\s*of\s*(inflationary|deflationary)\s*tilt\s*in the past 24 hours")):
    d["tilt24h"] = ("+" if m[2].lower() == "inflationary" else "−") + m[1]; d["tilt24Dir"] = m[2].capitalize()
if (m := g(r"total of ([\d.]+)\s*microradians?")): d["tiltTotal"] = "+" + m[1]
if (m := g(r"Summary:\s*(.{20,600}?)(?=\s(?:Current|Overview|Recent|Hazard)|$)")): d["summary"] = m[1].strip()
if (m := g(r"(\w+day,\s+\w+\s+\d{1,2},\s+\d{4},\s+\d{1,2}:\d{2}\s*[AP]M\s*HST)")): d["updatedLabel"] = m[1]
OUT.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n")
print(json.dumps(d, indent=2, ensure_ascii=False))
