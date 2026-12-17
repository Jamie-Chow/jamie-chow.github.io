"""Build website thumbnails and a map from the watched/played selection."""
import base64
import hashlib
import io
import json
import os
import sys
import tempfile
from collections import defaultdict
from math import ceil, cos, log1p, radians
from pathlib import Path
from PIL import Image, ImageDraw, ImageOps

source, site = (Path(value).resolve() for value in sys.argv[1:3])
payload = json.load(sys.stdin)
dest = site / "assets/footprints/data"
dest.mkdir(parents=True, exist_ok=True)
cache_dir = site.parent / ".site-tools/footprints-art"
cache_dir.mkdir(parents=True, exist_ok=True)
cache_file = cache_dir / (hashlib.sha256(str(site).encode()).hexdigest()[:16] + ".json")
try:
    cache = json.loads(cache_file.read_text("utf8"))
except (OSError, ValueError):
    cache = {}

def atomic(target, writer):
    with tempfile.NamedTemporaryFile(dir=target.parent, delete=False) as tmp:
        name = tmp.name
    try:
        writer(name)
        os.replace(name, target)
    finally:
        Path(name).unlink(missing_ok=True)

columns, width, height = 8, 102, 148
buckets = defaultdict(list)
sources = {}
for work, file in payload["images"]:
    bucket = hashlib.sha256(work.encode()).digest()[0] % 64
    if file.startswith("data:image/"):
        try:
            content = base64.b64decode(file.split(",", 1)[1], validate=True)
        except (ValueError, IndexError):
            continue
        sources[work] = content
        buckets[bucket].append((work, hashlib.sha256(content).hexdigest(), len(content), 0))
        continue
    image = source / file
    if image.is_file():
        st = image.stat()
        sources[work] = image
        buckets[bucket].append((work, file, st.st_size, st.st_mtime_ns))
slots, rows = {}, []
for bucket in range(64):
    name = f"covers-{bucket:02x}.webp"
    records = sorted(buckets[bucket])
    stamp = hashlib.sha256(("v2|" + json.dumps(records, ensure_ascii=False)).encode()).hexdigest()
    current = cache.get(name, {})
    if current.get("stamp") != stamp or not (dest / name).exists():
        accepted = []
        sheet = Image.new("RGB", (columns*width, max(1,ceil(len(records)/columns))*height), "#202b33")
        for work, _, _, _ in records:
            try:
                media = sources[work]
                with Image.open(io.BytesIO(media) if isinstance(media, bytes) else media) as im:
                    im.draft("RGB", (width*2,height*2))
                    poster = ImageOps.exif_transpose(im).convert("RGB")
                    poster.thumbnail((width,height), Image.Resampling.LANCZOS)
            except (OSError, ValueError):
                continue
            i = len(accepted)
            x,y = (i%columns)*width + (width-poster.width)//2, (i//columns)*height + (height-poster.height)//2
            sheet.paste(poster,(x,y))
            accepted.append(work)
        nrows = max(1,ceil(len(accepted)/columns))
        sheet = sheet.crop((0,0,columns*width,nrows*height))
        atomic(dest/name, lambda f: sheet.save(f,format="WEBP",quality=73,method=3))
        current = {"stamp":stamp,"works":accepted,"rows":nrows}
        cache[name] = current
    rows.append(current["rows"])
    slots.update({work:[bucket,i] for i,work in enumerate(current["works"])})

featured = [key for key in payload["featured"] if key in slots]
stamp = hashlib.sha256(json.dumps([(key,slots[key],cache[f"covers-{slots[key][0]:02x}.webp"]["stamp"]) for key in featured]).encode()).hexdigest()
if cache.get("featured") != stamp or not (dest/"featured.webp").is_file():
    plate=Image.new("RGB",(6*width,max(1,ceil(len(featured)/6))*height),"#202b33")
    for pos,key in enumerate(featured):
        bucket,i=slots[key]; x,y=i%columns*width,i//columns*height
        with Image.open(dest/f"covers-{bucket:02x}.webp") as tiled:
            plate.paste(tiled.crop((x,y,x+width,y+height)),(pos%6*width,pos//6*height))
    atomic(dest/"featured.webp",lambda f:plate.save(f,format="WEBP",quality=87,method=4))
    cache["featured"]=stamp
geodata = source / "assets/map/geography.js"
stamp = hashlib.sha256(b"atlas-plate-v3" + geodata.read_bytes() + json.dumps(payload["points"]).encode()).hexdigest()
if cache.get("world") != stamp or not (dest/"world.webp").exists():
    raw = geodata.read_text("utf8").split("window.ATLAS_GEOGRAPHY = ",1)[1].strip().rstrip(";")
    world = json.loads(raw)["world"]
    w,h=1600,750
    map_image=Image.new("RGB",(w,h),"#0d1d29")
    draw=ImageDraw.Draw(map_image)
    def project(lon,lat):
        return (round((lon*cos(radians(lat*.54))+180)*w/360), round((83-lat)*h/148))
    for lat in range(-60,86,15):
        draw.line([project(lon,lat) for lon in range(-180,181,3)],fill="#203541",width=1)
    for lon in range(-180,181,20):
        draw.line([project(lon,lat) for lat in range(-69,86,2)],fill="#203541",width=1)
    for feature in world["features"]:
        geo=feature["geometry"]
        polygons=geo["coordinates"] if geo["type"]=="MultiPolygon" else [geo["coordinates"]]
        for poly in polygons:
            ring=[project(lon,lat) for lon,lat in poly[0]]
            if len(ring)>2: draw.polygon(ring,fill="#2b454a",outline="#476167")
            for hole in poly[1:]:
                if len(hole)>2: draw.polygon([project(lon,lat) for lon,lat in hole], fill="#0d1d29")
    for lon,lat,weight in sorted(payload["points"],key=lambda point:point[2]):
        x,y=project(lon,lat)
        r=min(4.8,.9+.62*log1p(weight))
        draw.ellipse((x-r,y-r,x+r,y+r),fill="#d9bb77" if weight>2 else "#8ca7a1")
        if weight>32:draw.ellipse((x-r-3,y-r-3,x+r+3,y+r+3),outline="#c3a66b",width=1)
    atomic(dest/"world.webp",lambda f:map_image.save(f,format="WEBP",quality=89,method=4))
    cache["world"]=stamp
atomic(cache_file,lambda f:Path(f).write_text(json.dumps(cache,ensure_ascii=False),"utf8"))
print(json.dumps({"columns":columns,"rows":rows,"slots":slots,"featured":featured},separators=(",",":")))
