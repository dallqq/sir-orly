"""Cross-platform storage paths and native packet-tooling discovery utilities."""
from __future__ import annotations

import os
from pathlib import Path
import shutil
import sys


def get_storage_dir(dev_default: Path | None = None) -> Path:
    """Resolve persistent storage directory for database, captures, and reports.

    - Respects explicit ``NETPULSE_STORAGE_DIR`` environment override.
    - When frozen via PyInstaller, prefers user AppData / XDG data dir so writes
      never land inside an ephemeral ``_MEI`` extraction folder.
    - When running in normal development mode, defaults to ``dev_default`` (typically ``backend/``).
    """
    custom_dir = os.environ.get("NETPULSE_STORAGE_DIR")
    if custom_dir:
        path = Path(custom_dir)
        path.mkdir(parents=True, exist_ok=True)
        return path

    is_frozen = bool(getattr(sys, "frozen", False))
    if not is_frozen and dev_default is not None:
        dev_default.mkdir(parents=True, exist_ok=True)
        return dev_default

    candidate_paths: list[Path] = []
    if sys.platform == "win32":
        for env_key in ("APPDATA", "LOCALAPPDATA"):
            base = os.environ.get(env_key)
            if base:
                candidate_paths.append(Path(base) / "NetPulse")
    elif sys.platform == "darwin":
        candidate_paths.append(Path.home() / "Library" / "Application Support" / "NetPulse")
    else:
        xdg = os.environ.get("XDG_DATA_HOME")
        if xdg:
            candidate_paths.append(Path(xdg) / "netpulse")
        candidate_paths.append(Path.home() / ".local" / "share" / "netpulse")

    if is_frozen:
        candidate_paths.append(Path(sys.executable).resolve().parent / "data")
    elif dev_default is not None:
        candidate_paths.append(dev_default)

    for candidate in candidate_paths:
        try:
            candidate.mkdir(parents=True, exist_ok=True)
            probe = candidate / ".write_test"
            probe.touch(exist_ok=True)
            probe.unlink(missing_ok=True)
            return candidate
        except OSError:
            continue

    fallback = Path.home() / ".netpulse"
    fallback.mkdir(parents=True, exist_ok=True)
    return fallback


def is_npcap_installed() -> bool:
    """Detect whether Npcap (Windows) or libpcap (Unix) capture runtime is available."""
    if sys.platform == "win32":
        system_root = Path(os.environ.get("SystemRoot", r"C:\Windows"))
        return (system_root / "System32" / "Npcap").exists() or (
            system_root / "SysWOW64" / "Npcap"
        ).exists()
    # On Linux/macOS, libpcap is typically provided by the OS / tcpdump
    return bool(shutil.which("tcpdump") or Path("/usr/lib/libpcap.dylib").exists())


def find_wireshark_executable() -> str | None:
    """Locate desktop Wireshark executable across Windows, macOS, and Linux."""
    candidates: list[str | None] = [shutil.which("wireshark")]
    if sys.platform == "win32":
        candidates.extend(
            [
                r"C:\Program Files\Wireshark\Wireshark.exe",
                r"C:\Program Files (x86)\Wireshark\Wireshark.exe",
            ]
        )
    elif sys.platform == "darwin":
        candidates.append("/Applications/Wireshark.app/Contents/MacOS/Wireshark")
    else:
        candidates.extend(["/usr/bin/wireshark", "/usr/local/bin/wireshark"])

    return next((c for c in candidates if c and Path(c).exists()), None)
