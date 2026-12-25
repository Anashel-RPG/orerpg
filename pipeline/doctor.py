"""npm run doctor: says what this computer can do. Calls nothing and costs nothing."""

import importlib.util, json, os, shutil, subprocess, sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import ai


def blender():
    s = ai.settings()
    c = [s.get("BLENDER"), shutil.which("blender"), "/Applications/Blender.app/Contents/MacOS/Blender"]
    c += sorted(
        map(
            str,
            Path(os.environ.get("ProgramFiles", "C:/Program Files"), "Blender Foundation").glob(
                "Blender */blender.exe"
            ),
        ),
        reverse=True,
    )
    return next((p for p in c if p and Path(p).is_file()), None)


def report():
    b, v = blender(), None
    if b:
        o = subprocess.run([b, "--version"], capture_output=True, text=True, timeout=60).stdout.split()
        v = o[1] if len(o) > 1 else None
    r = dict(
        python=sys.version.split()[0],
        key=ai.ready(),
        blender=v,
        pillow=bool(importlib.util.find_spec("PIL")),
        numpy=bool(importlib.util.find_spec("numpy")),
        render=ai.settings().get("ORRERY_RENDER", "yes") != "no",
    )
    k = Path(__file__).resolve().parent
    r["kit"] = all((k / "kit" / f).is_file() for f in json.load(open(k / "kit.json"))["files"])
    r["portraits"] = r["key"]
    r["tools"] = bool(v and int(v.split(".")[0]) >= 5 and r["pillow"] and r["numpy"] and r["kit"] and r["render"])
    r["maps"] = r["key"] and r["tools"]
    return r


if __name__ == "__main__":
    r = report()
    if "--json" in sys.argv:
        print(json.dumps(r))
    else:
        say = lambda ok, a, b: print(("ready    " if ok else "missing  ") + a + ("" if ok else "   → " + b))
        say(
            r["key"],
            "OpenAI or OpenRouter key",
            "in the app: Tools, Party, Edit the party, Connect OpenRouter. Or write one in .env",
        )
        say(r["pillow"] and r["numpy"], "Pillow", "npm run setup")
        say(r["kit"], "3D kit", "npm run setup")
        say(
            bool(r["blender"]) and int(r["blender"].split(".")[0]) >= 5,
            "Blender " + (r["blender"] or ""),
            "install Blender 5 from blender.org, or give its path in .env as BLENDER",
        )
        if not r["render"]:
            print("off      renders are off on this computer (ORRERY_RENDER=no)")
        print(
            "\nHero portraits from words:",
            "yes" if r["portraits"] else "no",
            "\nNew maps:",
            "yes" if r["maps"] else "no",
        )
