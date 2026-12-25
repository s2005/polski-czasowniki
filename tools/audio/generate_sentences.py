# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["torch>=2.2", "numpy", "safetensors", "huggingface_hub", "soundfile>=0.12"]
#
# [[tool.uv.index]]
# name = "pytorch-cpu"
# url = "https://download.pytorch.org/whl/cpu"
# explicit = true
#
# [tool.uv.sources]
# torch = { index = "pytorch-cpu" }
# ///
"""Read Polish sentences from a CSV and save one MP3 per sentence with Wilga 1.5.

uv run tools/audio/generate_sentences.py                          new and edited sentences
uv run tools/audio/generate_sentences.py --only 7A-04 --seed 3    another take of one sentence
uv run tools/audio/generate_sentences.py --text "Dzień dobry!"    quick test, saved as test.mp3
"""
import argparse, csv, io, json, re, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = "lion-ai/wilga-1.5"
# Words the voice misreads -> how to spell them for it. The app still shows the normal spelling.
SAY = {"spaghetti": "spagetti"}
REVISION = "c661db7166dda606b4bf5dff0b85667b04a1e392"  # pinned: the model brings its own code


def read_csv(path):
    raw = Path(path).read_bytes()
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = raw.decode("cp1250")  # Excel on a Polish Windows
    header = text.split("\n", 1)[0]
    rows = csv.DictReader(io.StringIO(text, newline=""), delimiter=";" if ";" in header else ",")
    if not {"id", "text"} <= set(rows.fieldnames or []):
        sys.exit(f"{path}: the first line must be: id,text")
    items = {}
    for row in rows:
        key, sentence = (row["id"] or "").strip(), (row["text"] or "").strip()
        if not key and not sentence:
            continue
        if not re.fullmatch(r"[\w-]+", key):
            sys.exit(f"Bad id {key!r}: use only letters, digits, - and _")
        if key in items:
            sys.exit(f"The id {key} is used twice")
        if not sentence or "_" in sentence:
            sys.exit(f"{key}: the sentence is empty or still has a gap")
        items[key] = sentence
    return items


def load_model(threads):
    from huggingface_hub import snapshot_download
    print("Loading Wilga 1.5 (the first run downloads about 150 MB)...", flush=True)
    folder = snapshot_download(REPO, revision=REVISION, allow_patterns=["pl/*", "wilga15/*", "vocoder.safetensors", "LICENSE", "NOTICE"])
    sys.path.insert(0, folder)
    from wilga15 import Wilga
    return Wilga("pl", model_dir=folder, threads=threads)


def save_manifest(path, manifest):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(manifest, ensure_ascii=False, indent=1), encoding="utf-8")
    tmp.replace(path)


def main():
    for stream in (sys.stdout, sys.stderr):
        stream.reconfigure(encoding="utf-8", errors="replace")
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--csv", default=HERE / "sentences.csv")
    p.add_argument("--out", type=Path, default=HERE.parents[1] / "audio" / "zdania")
    p.add_argument("--voice", default="marta", choices=["dorota", "marta", "zosia", "nela", "tomasz", "kuba", "jerzy"])
    p.add_argument("--speed", type=float, default=1.0, help="below 1 is slower")
    p.add_argument("--seed", type=int, default=0, help="another number gives another reading")
    p.add_argument("--only", nargs="+", metavar="ID", help="generate just these ids again")
    p.add_argument("--text", help="speak this text into test.mp3 and stop")
    p.add_argument("--threads", type=int, help="CPU threads to use")
    a = p.parse_args()
    import soundfile as sf
    a.out.mkdir(parents=True, exist_ok=True)

    def speak(model, text, path):
        for word, spoken in SAY.items():
            text = text.replace(word, spoken)
        audio = model.speak(text, voice=a.voice, speed=a.speed, seed=a.seed)
        tmp = path.with_suffix(".part")
        sf.write(str(tmp), audio, 24000, format="MP3", subtype="MPEG_LAYER_III")
        tmp.replace(path)

    if a.text:
        speak(load_model(a.threads), a.text, a.out / "test.mp3")
        print("Saved", a.out / "test.mp3")
        return

    items = read_csv(a.csv)
    path = a.out / "manifest.json"
    manifest = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
    if a.only:
        unknown = [k for k in a.only if k not in items]
        if unknown:
            sys.exit("Not in the CSV: " + ", ".join(unknown))
        todo = list(dict.fromkeys(a.only))
    else:
        # New or edited sentences only, so chosen takes are never overwritten.
        todo = [k for k, t in items.items() if manifest.get(k, {}).get("text") != t or not (a.out / f"{k}.mp3").exists()]
    if not todo:
        print("Nothing new. Use --only ID --seed N for another take, or another --out folder for another voice.")
        return
    model, start = load_model(a.threads), time.time()
    for i, key in enumerate(todo, 1):
        speak(model, items[key], a.out / f"{key}.mp3")
        manifest[key] = {"text": items[key], "file": f"{key}.mp3", "voice": a.voice, "speed": a.speed, "seed": a.seed}
        save_manifest(path, manifest)
        print(f"[{i}/{len(todo)}] {key}  {items[key]}", flush=True)
    print(f"Done: {len(todo)} files in {time.time() - start:.0f} s, saved in {a.out}")


if __name__ == "__main__":
    main()
