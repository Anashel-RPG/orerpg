"""Checks that nothing personal is in the files to publish: folders of a computer, addresses, keys, notes left in pictures and 3D files.
private/words.txt, when it exists, adds words of your own, one a line. Needs the zstd command for the 3D files."""

import json, re, shutil, subprocess, sys, tarfile
from pathlib import Path
from PIL import Image

R = Path(__file__).resolve().parents[1]
Image.MAX_IMAGE_PIXELS = None
SKIP = {"private", "data", "dist", "dist-file", "node_modules", ".git", ".env"}
W = R / "private/words.txt"
own = [w.strip().encode() for w in W.read_text(encoding="utf-8").splitlines() if w.strip()] if W.exists() else []
BAD = re.compile(
    rb"[A-Za-z]:\\Users\\\w+|/Users/\w+|/home/\w+|/var/folders/\w+|sk-[A-Za-z0-9_-]{24,}"
    + b"".join(b"|" + re.escape(w) for w in own),
    re.I,
)
MAIL = re.compile(rb"[\w.+-]{2,}@[\w-]{2,}\.(?:com|org|net|ai|io|ca)\b")
bad, n, z = [], 0, shutil.which("zstd")
for f in sorted(R.rglob("*")):
    p = f.relative_to(R)
    if not f.is_file() or p.parts[0] in SKIP or p.parts[:2] == ("checks", "results"):
        continue
    n += 1
    if (
        f.suffix == ".tar"
    ):  # its pieces are checked above, one by one. Here: the names it holds, and whose computer packed it
        with tarfile.open(f) as t:
            m = next(
                (
                    x
                    for x in t
                    if x.uname
                    or x.gname
                    or x.uid
                    or x.gid
                    or BAD.search(x.name.encode())
                    or not re.fullmatch(r"(pieces|stone)/[\w-]+\.(blend|png|json)", x.name)
                ),
                None,
            )
        if m:
            bad.append(f"{p}: {m.uname} {m.name}")
        continue
    b = f.read_bytes()
    if BAD.search(str(p).encode()):
        bad.append(f"{p}: its name")
    if f.suffix == ".blend" and b[:4] == b"\x28\xb5\x2f\xfd":
        if not z:
            sys.exit("Install zstd to check the 3D files.")
        b = subprocess.run([z, "-dcq", str(f)], capture_output=True, check=True).stdout
    if f.suffix in (".webp", ".png", ".jpg", ".jpeg"):
        i = Image.open(f)
        if i.getexif() or {
            "File",
            "Camera",
            "RenderTime",
            "Software",
            "parameters",
            "xmp",
            "XML:com.adobe.xmp",
            "comment",
        } & set(i.info):
            bad.append(f"{p}: notes inside the picture")
        continue  # the rest of a picture is noise, where any short word can appear by chance
    if f.suffix == ".blend":  # the same: only whole folders are searched
        m = re.search(rb"[A-Za-z]:\\Users\\\w+|/Users/\w+|/home/\w+|/var/folders/\w+", b)
    else:
        if f.suffix == ".orrery":
            d = json.loads(b)
            if d["author"] != "Orrery":
                bad.append(f"{p}: author")
            b = json.dumps(
                {k: v for k, v in d.items() if k not in ("jpeg", "plate0", "plate15", "facts0", "facts15", "sha256")},
                ensure_ascii=False,
            ).encode()
        m = BAD.search(b) or MAIL.search(b)
    if m:
        bad.append(f"{p}: {m[0].decode(errors='replace')[:60]}")
if bad:
    sys.exit("Not ready to publish:\n" + "\n".join("- " + x for x in bad))
print(n, "files hold nothing personal")
