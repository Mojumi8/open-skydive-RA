"""Assemble a Windows x64 helper runtime on any host; never execute Windows binaries here."""

from pathlib import Path
from urllib.request import urlretrieve
import hashlib, json, subprocess, sys, zipfile, shutil

ROOT = Path(__file__).resolve().parents[1]
WORK = ROOT / ".work/windows-runtime"
DEST = ROOT / "native-runtime/windows-x64"
URL = "https://www.python.org/ftp/python/3.14.11/python-3.14.11-embed-amd64.zip"
SHA256 = "52b9775fe08eb7344068fb2ea161482cd78fdccbbe921603271cd60aaaec5964"
PACKAGES = [
    "PyAutoGUI==0.9.54",
    "pymsgbox==2.0.1",
    "PyScreeze==1.0.1",
    "pytweening==1.2.0",
    "PyGetWindow==0.0.9",
    "PyRect==0.2.0",
    "pyperclip==1.11.0",
    "pypdf==7.4.0",
]


def extract(archive, dest):
    with zipfile.ZipFile(archive) as z:
        for name in z.namelist():
            target = (dest / name).resolve()
            if not target.is_relative_to(dest.resolve()):
                raise RuntimeError("Archive path escaped the runtime directory")
        z.extractall(dest)


def main():
    WORK.mkdir(parents=True, exist_ok=True)
    DEST.mkdir(parents=True, exist_ok=True)
    (ROOT / "native-bin/win32-x64").mkdir(parents=True, exist_ok=True)
    archive = WORK / "python.zip"
    if not archive.exists() or hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        print("Downloading verified CPython 3.14.11 Windows x64 embeddable runtime...")
        urlretrieve(URL, archive)
    if hashlib.sha256(archive.read_bytes()).hexdigest() != SHA256:
        raise RuntimeError("CPython SHA-256 did not match the official release page")
    extract(archive, DEST)
    wheels = WORK / "wheels"
    wheels.mkdir(exist_ok=True)
    subprocess.run(
        [sys.executable, "-m", "pip", "wheel", "--no-deps", "--wheel-dir", str(wheels), *PACKAGES],
        check=True,
    )
    subprocess.run(
        [
            sys.executable,
            "-m",
            "pip",
            "download",
            "--platform",
            "win_amd64",
            "--python-version",
            "3.14",
            "--implementation",
            "cp",
            "--abi",
            "cp314",
            "--only-binary=:all:",
            "--no-deps",
            "--dest",
            str(wheels),
            "Pillow==12.3.0",
        ],
        check=True,
    )
    site = DEST / "Lib/site-packages"
    site.mkdir(parents=True, exist_ok=True)
    manifest = []
    for wheel in sorted(wheels.glob("*.whl")):
        if not (wheel.name.endswith("none-any.whl") or "cp314-cp314-win_amd64" in wheel.name):
            raise RuntimeError("Unexpected platform wheel: " + wheel.name)
        extract(wheel, site)
        manifest.append(
            {"file": wheel.name, "sha256": hashlib.sha256(wheel.read_bytes()).hexdigest()}
        )
    (DEST / "python314._pth").write_text("python314.zip\n.\nLib\\site-packages\nimport site\n")
    (DEST / "RUNTIME_PROVENANCE.json").write_text(
        json.dumps(
            {
                "python": "3.14.11",
                "platform": "Windows x64",
                "source": URL,
                "sourceSha256": SHA256,
                "officialRelease": "https://www.python.org/downloads/release/python-31411/",
                "wheels": manifest,
                "note": "Assembled cross-platform; native Windows execution requires a Windows host. No pip/venv/Whisper runtime is bundled.",
            },
            indent=2,
        )
    )
    print("Windows helper runtime assembled:", DEST)


if __name__ == "__main__":
    main()
