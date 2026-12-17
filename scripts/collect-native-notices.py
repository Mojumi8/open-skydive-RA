from pathlib import Path
import importlib.metadata as m, json, shutil, sys

ROOT = Path(__file__).resolve().parents[1]
DEST = ROOT / "docs/licenses/native"
DEST.mkdir(parents=True, exist_ok=True)
rows = []
for name in [
    "pypdf",
    "numpy",
    "Pillow",
    "PyAutoGUI",
    "PyScreeze",
    "pytweening",
    "pymsgbox",
    "PyGetWindow",
    "PyRect",
    "pyperclip",
    "PyInstaller",
    "altgraph",
    "packaging",
    "setuptools",
]:
    try:
        d = m.distribution(name)
    except m.PackageNotFoundError:
        continue
    files = []
    for entry in d.files or []:
        if Path(entry).name.lower().startswith(("license", "copying", "notice", "authors")):
            source = Path(d.locate_file(entry))
            if source.is_file():
                target = DEST / (name + "-" + d.version) / str(entry).replace("../", "")
                target.parent.mkdir(parents=True, exist_ok=True)
                shutil.copyfile(source, target)
                files.append(str(target.relative_to(ROOT / "docs")))
    rows.append(
        {
            "name": name,
            "version": d.version,
            "license": d.metadata.get("License-Expression") or d.metadata.get("License"),
            "files": files,
        }
    )
for python_license in [
    Path(sys.base_prefix) / "LICENSE",
    Path(sys.base_prefix) / "LICENSE.txt",
    Path(sys.base_prefix)
    / ("lib/python" + str(sys.version_info.major) + "." + str(sys.version_info.minor))
    / "LICENSE.txt",
]:
    if python_license.exists():
        shutil.copyfile(python_license, DEST / "Python-build-runtime-LICENSE.txt")
        break
windows = ROOT / "native-runtime/windows-x64/LICENSE.txt"
if windows.exists():
    shutil.copyfile(windows, DEST / "Python-Windows-3.14.11-LICENSE.txt")
(ROOT / "docs/licenses/native-manifest.json").write_text(
    json.dumps(
        {
            "note": "Components across platform helper builds and optional developer/runtime environments. Linux helper excludes PyAutoGUI and Python Xlib. Optional Whisper is installed separately, not bundled in the helper.",
            "components": rows,
        },
        indent=2,
    )
)
print("Native notice records:", len(rows))
