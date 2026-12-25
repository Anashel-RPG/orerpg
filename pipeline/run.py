"""One map, one command:
  npm run map -- <map.uvtt | map.dd2vtt | map.df2vtt | plan.json> <name> ["--title=The cottage"] [--resume] [--room]

A VTT file is read by AI. A plan.json, written by hand or by an assistant, skips that step. Everything lands in data/maps/<name>/.
The file for the app is <name>.orrery and report.json holds the seconds and the dollars. --resume starts again after a stop and never repaints a view that exists.
--room stops once the room stands in 3D, before any painting, so that its furniture can be placed. --resume then paints it."""

import json, os, re, subprocess, sys, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

H = Path(__file__).resolve().parent
sys.path.insert(0, str(H))
import doctor, limits

MAPS = H.parent / "data/maps"


def read_vtt(path):
    """Refuses a file the rest cannot use, before anything is spent."""
    try:
        v = json.load(open(path, encoding="utf-8"))
        w, d = (v["resolution"]["map_size"][k] for k in "xy")
        k, walls, image = v["resolution"]["pixels_per_grid"], v["line_of_sight"], v["image"]
        lines = [[[p["x"], p["y"]] for p in l] for l in walls]
        doors = [[[p["x"], p["y"]] for p in o["bounds"]] for o in v["portals"]]
        k + 0, image + ""
    except (ValueError, KeyError, TypeError):
        sys.exit("This is not a Universal VTT file with its picture inside.")
    bad = limits.size_fault(w, d)
    if bad:
        sys.exit(bad)
    if not walls:
        sys.exit("This file holds no walls. Export it again with its walls, or write a plan (docs/MAPS.md).")
    if len(image) > 60 << 20 or k <= 0:
        sys.exit("The picture in this file is too large. Export it at 70 to 140 pixels a square.")
    bad = limits.line_fault(lines, doors, w, d) or limits.picture_fault(image, w, d, k)
    if bad:
        sys.exit(bad)


def main():
    a = [x for x in sys.argv[1:] if not x.startswith("--")]
    title = next((x[8:] for x in sys.argv if x.startswith("--title=")), None)
    if len(a) != 2:
        sys.exit(__doc__)
    src, name, again, room = Path(a[0]).resolve(), a[1], "--resume" in sys.argv, "--room" in sys.argv
    if not re.fullmatch(r"[a-z][a-z0-9-]{1,39}", name):
        sys.exit("The name is 2 to 40 characters: small letters, digits and hyphens, starting with a letter.")
    if not src.is_file():
        sys.exit(f"{src} does not exist.")
    planned = src.suffix == ".json"
    if planned:
        import plan

        P = json.load(open(src, encoding="utf-8"))
        bad = plan.check(P)
        if bad:
            sys.exit("The plan has faults:\n" + "\n".join("- " + b for b in bad))
    else:
        read_vtt(src)
    can = doctor.report()
    free = room and (MAPS / name / "plan.json").exists()  # building and rendering call no model
    if not can["tools" if free else "maps"]:
        sys.exit("This computer cannot make a map yet. Run: npm run setup")
    F = MAPS / name
    if F.exists() and not again:
        sys.exit(f"{name} exists already: choose another name, or add --resume to finish it.")
    W = F / "win"
    W.mkdir(parents=True, exist_ok=True)
    env = dict(
        os.environ,
        ORRERY_WORK=str(MAPS),
        ORRERY_USAGE=str(F / "usage.jsonl"),
        PYTHONDONTWRITEBYTECODE="1",
        PYTHONUTF8="1",
        LIVE=str(F / "live"),
    )
    dev = doctor.ai.settings().get("ORRERY_DEVICE")
    if dev:
        env["ORRERY_DEVICE"] = dev
    B, T0, steps = str(doctor.blender()), time.time(), []

    def run(what, cmd, done=None, **more):
        if done and again and Path(done).exists():
            return
        t = time.time()
        print(f"STEP {what}", flush=True)
        blender = str(cmd[0]) == B
        for turn in range(2 if blender else 1):  # Blender may start again once. A paid step is never repeated by itself
            p = subprocess.run(
                [str(c) for c in cmd],
                env={**env, **more},
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                cwd=H,
            )
            ok = p.returncode == 0 and "Traceback" not in p.stdout + p.stderr
            if ok:
                break
        steps.append(dict(step=what, start=round(t - T0, 1), seconds=round(time.time() - t, 1)))
        if not ok:
            (F / "error.txt").write_text(p.stdout[-6000:] + "\n" + p.stderr[-6000:], encoding="utf-8")
            sys.exit(f"Stopped at: {what}. " + ((p.stderr.strip() or p.stdout.strip()).splitlines() or [""])[-1][:300])

    py = lambda f, *q: [sys.executable, H / f, *q]
    if planned:
        plan.write(P, F)
        src = F / "map.uvtt"
    else:
        if src != F / "map.uvtt":
            (F / "map.uvtt").write_bytes(src.read_bytes())
        src = F / "map.uvtt"
        run("Reading the walls, rooms and objects", py("understand.py", src, F), F / "plan.json")

    def build():
        if not planned:
            run("Looking closer at each room", py("locate.py", F), F / "boxed")
            (F / "boxed").touch()
        run("Building the 3D model", [B, "-b", "--factory-startup", "-P", "build.py", "--", F, name], F / "map.blend")

    def bare():
        """The same room without its furniture: what one sees where an object is taken away."""
        A, O = json.load(open(F / "plan.json", encoding="utf-8")), F / "bare"
        k = 60 if A["w"] * A["d"] > 260 else 80
        done = O / "part-0.jpg"
        run(
            "Emptying the room",
            [B, "-b", "--factory-startup", "-P", "build.py", "--", F, "bare"],
            done,
            BARE="1",
            ORRERY_WORK=str(F),
        )
        run(
            "Emptying the room",
            [B, "-b", O / "map.blend", "-P", "shot.py", "--", O, "0", f"full:0:0:{A['w']}:{A['d']}:{k}"],
            done,
        )
        for f in ("map.blend", "part-0.exr", "fires.json"):
            (O / f).unlink(missing_ok=True)

    def model():
        build()
        views("0", "15")

    def views(*which):
        A = json.load(open(F / "plan.json", encoding="utf-8"))
        px = 120 if A["w"] * A["d"] > 260 else 160
        for v in which:  # one after the other: two Blenders starting together can crash
            run(
                f"Rendering the view at {v} degrees",
                [B, "-b", F / "map.blend", "-P", "shot.py", "--", W, v, f"full:0:0:{A['w']}:{A['d']}:{px}"],
                W / f"part-{v}.exr",
            )
            run(
                f"Measuring heights and light at {v} degrees",
                [B, "-b", "--factory-startup", "-P", "facts.py", "--", A["d"], W / f"part-{v}.exr", v],
                W / f"part-{v}-s.png",
            )

    if room:
        build()
        views("0")
        bare()
        if not (F / "report.json").exists():
            json.dump(dict(title=title or name), open(F / "room.json", "w"))
        print(f"ROOM {name}")
        return
    with ThreadPoolExecutor(2) as e:
        jobs = [e.submit(model), e.submit(run, "Writing the art direction", py("direct.py", F), F / "direction.json")]
        [j.result() for j in jobs]
    for v in ("0", "15"):
        run(f"Painting the view at {v} degrees", py("paint.py", F, name), F / f"painted-{v}.jpg", ONLY=v)
        run(f"Putting the walls back in place at {v} degrees", py("straighten.py", F, v), F / f"drawn-{v}.jpg")
    run("Preparing walls, doors and fog", py("pack.py", F, name, src))
    run("Writing the map file", py("orrery.py", F, title or name.replace("-", " ").capitalize()))
    from PIL import Image

    t = Image.open(F / "painted-0.jpg").convert("RGB")
    t.thumbnail((640, 640))
    t.save(F / "thumb.jpg", quality=86)
    use = [json.loads(l) for l in open(F / "usage.jsonl", encoding="utf-8")]
    r = dict(
        name=name,
        title=title or name,
        seconds=round(time.time() - T0),
        dollars=round(sum(u["dollars"] for u in use), 2),
        steps=steps,
        calls=[{k: u[k] for k in ("what", "model", "dollars", "seconds")} for u in use],
    )
    json.dump(r, open(F / "report.json", "w"), indent=1)
    (F / "error.txt").unlink(missing_ok=True)
    (F / "room.json").unlink(missing_ok=True)
    print(f"DONE {name}: {r['seconds']} seconds, about {r['dollars']} US dollars")


if __name__ == "__main__":
    main()
