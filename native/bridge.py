"""open-skydive-RA native helper. One JSON request on stdin, one JSON response."""

import sys, json, platform, os

# JSON pipes are UTF-8 on every OS, including Windows legacy code pages and
# the isolated embeddable interpreter, which may ignore PYTHONUTF8.
for stream in (sys.stdin, sys.stdout, sys.stderr):
    if hasattr(stream, "reconfigure"):
        stream.reconfigure(encoding="utf-8", errors="backslashreplace")
# MouseInfo is an optional coordinate-inspector GUI; desktop input does not need Tk.
sys.modules["mouseinfo"] = None
if platform.system() == "Windows":
    try:
        import ctypes

        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        pass
_MODEL_CACHE = {}


def main(req):
    action, args = req["action"], req.get("args", {})
    if action == "doctor":
        import importlib.util

        modules = {
            m: importlib.util.find_spec(m) is not None
            for m in ["pyautogui", "pypdf", "faster_whisper"]
        }
        if platform.system() == "Linux":
            import ctypes.util

            modules["native_input"] = bool(
                ctypes.util.find_library("X11") and ctypes.util.find_library("Xtst")
            )
        else:
            modules["native_input"] = modules["pyautogui"]
        return {
            "platform": platform.system(),
            "python": platform.python_version(),
            "session": os.getenv("XDG_SESSION_TYPE", ""),
            "modules": modules,
        }
    if action == "read_pdf":
        from pypdf import PdfReader

        reader = PdfReader(args["path"])
        if reader.is_encrypted:
            raise ValueError("Encrypted PDFs must be unlocked locally before reading.")
        start = max(1, int(args.get("startPage", 1)))
        end = min(len(reader.pages), int(args.get("endPage", 10)))
        if start > end or end - start >= 30:
            raise ValueError("Choose a valid range of at most 30 pages.")
        pages = []
        remaining = 50000
        for number in range(start, end + 1):
            text = (reader.pages[number - 1].extract_text() or "")[:remaining]
            pages.append({"page": number, "text": text})
            remaining -= len(text)
            if remaining <= 0:
                break
        return {
            "path": args["path"],
            "totalPages": len(reader.pages),
            "pages": pages,
            "truncated": remaining <= 0,
            "note": "Scanned pages may need OCR; verify extracted equations and tables against the PDF.",
        }
    if action == "transcribe":
        from faster_whisper import WhisperModel

        name = args.get("model", "small")
        if name not in _MODEL_CACHE:
            _MODEL_CACHE[name] = WhisperModel(name, device="cpu", compute_type="int8")
        model = _MODEL_CACHE[name]
        segments, _ = model.transcribe(
            args["path"],
            language=None if args.get("language") == "auto" else args.get("language"),
            vad_filter=True,
            beam_size=3,
            initial_prompt=args.get('prompt') or None,
        )
        return " ".join(s.text.strip() for s in segments).strip()
    if platform.system() == "Linux" and os.getenv("XDG_SESSION_TYPE") == "wayland":
        raise RuntimeError(
            "Native input requires an X11 session on Linux. Isolated browser actions work on Wayland."
        )
    if platform.system() == "Linux":
        from linux_input import X11Input, primary_geometry

        if action == "geometry":
            return primary_geometry()
        driver = X11Input()
        try:
            if action == "position":
                return driver.position()
            if action == "click":
                return driver.click(args["x"], args["y"])
            if action == "paste":
                return driver.key(["ctrl", "v"])
            if action == "key":
                return driver.key(args["keys"])
            if action == "scroll":
                return driver.scroll(args["amount"])
            raise ValueError("Unknown native operation")
        finally:
            driver.close()
    import pyautogui as gui

    gui.FAILSAFE = True
    gui.PAUSE = 0.08
    if action == "geometry":
        return {"x": 0, "y": 0, "width": gui.size().width, "height": gui.size().height}
    if action == "position":
        return dict(zip(("x", "y"), gui.position()))
    if action == "click":
        x, y = int(args["x"]), int(args["y"])
        gui.click(x=x, y=y, button=args.get("button", "left"), clicks=1)
        return "Clicked at (%d, %d)" % (x, y)
    if action == "paste":
        gui.hotkey("command" if platform.system() == "Darwin" else "ctrl", "v")
        return "Pasted text into the focused application."
    if action == "key":
        keys = args["keys"]
        if (
            not keys
            or len(keys) > 5
            or any(k not in gui.KEYBOARD_KEYS and k not in ["command", "win"] for k in keys)
        ):
            raise ValueError("Unsupported key combination")
        gui.hotkey(*keys)
        return "Pressed " + "+".join(keys)
    if action == "scroll":
        gui.scroll(max(-20, min(20, int(args["amount"]))))
        return "Scrolled the desktop."
    raise ValueError("Unknown native operation")


def respond(request):
    try:
        return {"result": main(request)}
    except Exception as exc:
        return {"error": str(exc)}


if "--server" in sys.argv:
    for line in sys.stdin:
        try:
            request = json.loads(line)
            response = respond(request)
            response["id"] = request.get("id")
        except Exception as exc:
            response = {"error": str(exc)}
        print(json.dumps(response, ensure_ascii=False), flush=True)
else:
    print(json.dumps(respond(json.load(sys.stdin)), ensure_ascii=False), flush=True)
