"""PyInstaller Automation Script for NetPulse Desktop Tauri Sidecar (FastAPI + Uvicorn)."""
from pathlib import Path
import subprocess
import sys


def build() -> None:
    backend_dir = Path(__file__).resolve().parent
    root_dir = backend_dir.parent
    bin_dir = root_dir / "src-tauri" / "bin"
    bin_dir.mkdir(parents=True, exist_ok=True)

    # Target triple for Windows 64-bit
    target_name = "backend-x86_64-pc-windows-msvc.exe"
    output_path = bin_dir / target_name

    print(f"[*] Building frozen FastAPI sidecar executable for Tauri: {target_name}")
    print(f"[*] Target destination: {output_path}")

    cmd = [
        sys.executable,
        "-m",
        "PyInstaller",
        "--noconfirm",
        "--onefile",
        "--clean",
        "--name",
        "backend",
        "--distpath",
        str(bin_dir),
        "--workpath",
        str(backend_dir / "build"),
        "--specpath",
        str(backend_dir),
        "--paths",
        str(backend_dir),
        "--collect-all",
        "scapy",
        "--collect-all",
        "reportlab",
        "--collect-all",
        "sqlmodel",
        "--collect-all",
        "mac_vendor_lookup",
        "--collect-all",
        "uvicorn",
        "--collect-all",
        "websockets",
        "--collect-all",
        "certifi",
        "--hidden-import",
        "httpx",
        "--hidden-import",
        "httpcore",
        "--hidden-import",
        "h11",
        "--hidden-import",
        "anyio",
        "--hidden-import",
        "sqlite3",
        "--hidden-import",
        "fastapi",
        "--hidden-import",
        "starlette",
        "--hidden-import",
        "icmplib",
        "--hidden-import",
        "psutil",
        "--hidden-import",
        "aiosmtplib",
        str(backend_dir / "sidecar_main.py"),
    ]

    print("[*] Running PyInstaller command:")
    print(" ".join(cmd))
    subprocess.check_call(cmd)

    dist_exe = bin_dir / "backend.exe"
    if dist_exe.exists():
        if output_path.exists():
            output_path.unlink()
        dist_exe.rename(output_path)
        print(f"[+] Successfully compiled and renamed sidecar: {output_path}")
    elif output_path.exists():
        print(f"[+] Sidecar executable already exists at: {output_path}")
    else:
        raise FileNotFoundError(f"Neither {dist_exe} nor {output_path} was produced by PyInstaller.")


if __name__ == "__main__":
    build()
