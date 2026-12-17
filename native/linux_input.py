"""Original X11 input backend using the system X11/XTEST APIs (no Python Xlib dependency)."""

import ctypes as C
import ctypes.util
import subprocess, re


class X11Input:
    def __init__(self):
        self.x = C.CDLL(ctypes.util.find_library("X11") or "libX11.so.6")
        self.test = C.CDLL(ctypes.util.find_library("Xtst") or "libXtst.so.6")
        self.x.XOpenDisplay.argtypes = [C.c_char_p]
        self.x.XOpenDisplay.restype = C.c_void_p
        self.x.XDefaultRootWindow.argtypes = [C.c_void_p]
        self.x.XDefaultRootWindow.restype = C.c_ulong
        self.x.XCloseDisplay.argtypes = [C.c_void_p]
        self.x.XSync.argtypes = [C.c_void_p, C.c_int]
        self.x.XStringToKeysym.argtypes = [C.c_char_p]
        self.x.XStringToKeysym.restype = C.c_ulong
        self.x.XKeysymToKeycode.argtypes = [C.c_void_p, C.c_ulong]
        self.x.XKeysymToKeycode.restype = C.c_ubyte
        self.x.XQueryPointer.argtypes = [
            C.c_void_p,
            C.c_ulong,
            C.POINTER(C.c_ulong),
            C.POINTER(C.c_ulong),
            C.POINTER(C.c_int),
            C.POINTER(C.c_int),
            C.POINTER(C.c_int),
            C.POINTER(C.c_int),
            C.POINTER(C.c_uint),
        ]
        self.test.XTestFakeMotionEvent.argtypes = [C.c_void_p, C.c_int, C.c_int, C.c_int, C.c_ulong]
        self.test.XTestFakeButtonEvent.argtypes = [C.c_void_p, C.c_uint, C.c_int, C.c_ulong]
        self.test.XTestFakeKeyEvent.argtypes = [C.c_void_p, C.c_uint, C.c_int, C.c_ulong]
        self.display = self.x.XOpenDisplay(None)
        if not self.display:
            raise RuntimeError("Cannot open the X11 display. Check DISPLAY and XAUTHORITY.")

    def close(self):
        if self.display:
            self.x.XSync(self.display, 0)
            self.x.XCloseDisplay(self.display)
            self.display = None

    def position(self):
        root, child = C.c_ulong(), C.c_ulong()
        x, y, wx, wy = C.c_int(), C.c_int(), C.c_int(), C.c_int()
        mask = C.c_uint()
        ok = self.x.XQueryPointer(
            self.display,
            self.x.XDefaultRootWindow(self.display),
            C.byref(root),
            C.byref(child),
            C.byref(x),
            C.byref(y),
            C.byref(wx),
            C.byref(wy),
            C.byref(mask),
        )
        if not ok:
            raise RuntimeError("Cannot read the X11 pointer position.")
        return {"x": x.value, "y": y.value}

    def failsafe(self):
        p = self.position()
        if p["x"] == 0 and p["y"] == 0:
            raise RuntimeError("Native input paused: pointer is in the top-left fail-safe corner.")

    def click(self, x, y):
        self.failsafe()
        self.test.XTestFakeMotionEvent(self.display, -1, int(x), int(y), 0)
        self.test.XTestFakeButtonEvent(self.display, 1, 1, 0)
        self.test.XTestFakeButtonEvent(self.display, 1, 0, 20)
        return "Clicked at (%d, %d)" % (x, y)

    def key(self, keys):
        self.failsafe()
        names = {
            "ctrl": "Control_L",
            "control": "Control_L",
            "shift": "Shift_L",
            "alt": "Alt_L",
            "win": "Super_L",
            "command": "Super_L",
            "enter": "Return",
            "return": "Return",
            "esc": "Escape",
            "escape": "Escape",
            "tab": "Tab",
            "backspace": "BackSpace",
            "delete": "Delete",
            "space": "space",
            "up": "Up",
            "down": "Down",
            "left": "Left",
            "right": "Right",
            "home": "Home",
            "end": "End",
            "pageup": "Prior",
            "pagedown": "Next",
            "insert": "Insert",
        }
        codes = []
        for key in keys:
            name = names.get(
                key.lower(), key.upper() if re.fullmatch(r"f\d{1,2}", key.lower()) else key
            )
            if not (
                name in names.values()
                or len(name) == 1
                or re.fullmatch(r"F(?:[1-9]|1[0-9]|2[0-4])", name)
            ):
                raise ValueError("Unsupported key combination")
            code = self.x.XKeysymToKeycode(
                self.display, self.x.XStringToKeysym(name.encode("ascii"))
            )
            if not code:
                raise ValueError("Key is not available in the current keyboard layout: " + key)
            codes.append(code)
        for code in codes:
            self.test.XTestFakeKeyEvent(self.display, code, 1, 0)
        for code in reversed(codes):
            self.test.XTestFakeKeyEvent(self.display, code, 0, 0)
        return "Pressed " + "+".join(keys)

    def scroll(self, amount):
        self.failsafe()
        amount = max(-20, min(20, int(amount)))
        button = 4 if amount > 0 else 5
        for _ in range(abs(amount)):
            self.test.XTestFakeButtonEvent(self.display, button, 1, 0)
            self.test.XTestFakeButtonEvent(self.display, button, 0, 0)
        return "Scrolled the desktop."


def primary_geometry():
    try:
        result = subprocess.run(
            ["xrandr", "--listmonitors"], capture_output=True, text=True, timeout=3, check=True
        )
        for line in result.stdout.splitlines():
            if "*" in line:
                match = re.search(r"(\d+)/(?:\d+)x(\d+)/(?:\d+)([+-]\d+)([+-]\d+)", line)
                if match:
                    width, height, x, y = map(int, match.groups())
                    return {"x": x, "y": y, "width": width, "height": height}
    except (OSError, subprocess.SubprocessError):
        pass
    return None
