"""Download hash-checked public speech fixtures; never included in release packages.

Run with the optional voice Python: native/.venv/bin/python scripts/prepare-voice-fixtures.py
The English WAV conversion uses PyAV, already required by faster-whisper.
"""

import hashlib
import json
from pathlib import Path
import urllib.request
import wave

ROOT = Path(__file__).resolve().parent.parent / ".work" / "voice-check"
FIXTURES = [
    {
        "file": "jfk.flac",
        "url": "https://raw.githubusercontent.com/openai/whisper/main/tests/jfk.flac",
        "sha256": "63a4b1e4c1dc655ac70961ffbf518acd249df237e5a0152faae9a4a836949715",
        "source": "https://github.com/openai/whisper/tree/main/tests",
    },
    {
        "file": "asr_example_zh.wav",
        "url": "https://isv-data.oss-cn-hangzhou.aliyuncs.com/ics/MaaS/ASR/test_audio/asr_example_zh.wav",
        "sha256": "a1bd32dc78493c123f9625a66deee562aed2895f53fbc39f2cca3be7e6f4f20f",
        "source": "https://github.com/modelscope/FunASR/blob/main/README.md",
    },
]


def prepare():
    ROOT.mkdir(parents=True, exist_ok=True)
    for fixture in FIXTURES:
        path = ROOT / fixture["file"]
        if path.exists():
            data = path.read_bytes()
        else:
            with urllib.request.urlopen(fixture["url"], timeout=45) as response:
                data = response.read(25 * 1024 * 1024 + 1)
        if len(data) > 25 * 1024 * 1024:
            raise ValueError("Speech fixture exceeds 25MiB")
        if hashlib.sha256(data).hexdigest() != fixture["sha256"]:
            raise ValueError(f"Fixture checksum changed: {fixture['file']}")
        path.write_bytes(data)
        print(f"Verified {fixture['file']}: {len(data)} bytes")

    import av

    with av.open(str(ROOT / "jfk.flac")) as source:
        resampler = av.AudioResampler(format="s16", layout="mono", rate=16000)
        with wave.open(str(ROOT / "jfk.wav"), "wb") as target:
            target.setnchannels(1)
            target.setsampwidth(2)
            target.setframerate(16000)
            for frame in source.decode(audio=0):
                for output in resampler.resample(frame):
                    target.writeframes(output.to_ndarray().tobytes())
            for output in resampler.resample(None):
                target.writeframes(output.to_ndarray().tobytes())
    (ROOT / "fixtures.json").write_text(
        json.dumps(FIXTURES, indent=2), encoding="utf-8"
    )
    print("Ready. Optional speech models download on first test unless already cached.")


if __name__ == "__main__":
    prepare()
