"""Real-Time Internet Download, Upload & Latency Speed Test Engine."""
import asyncio
from datetime import datetime, timezone
import os
import time
from typing import Any
import httpx
from app.services.ws_manager import ws_manager

_DOWNLOAD_URLS = [
    "https://speed.cloudflare.com/__down?bytes=10000000",
    "https://speed.hetzner.de/10MB.bin",
    "https://proof.ovh.net/files/10Mb.dat",
]

_UPLOAD_URLS = [
    "https://speed.cloudflare.com/__up",
    "https://httpbin.org/post",
]

_PING_URLS = [
    "https://speed.cloudflare.com/__down?bytes=0",
    "https://1.1.1.1/cdn-cgi/trace",
    "https://www.google.com/generate_204",
]

# Active cancellation event for the currently running speed test
_cancel_event: asyncio.Event | None = None


def request_speedtest_cancel() -> bool:
    """Signal any in-flight speed test to stop immediately."""
    if _cancel_event is not None:
        _cancel_event.set()
        return True
    return False


async def _measure_http_ping(
    client: httpx.AsyncClient,
    cancel: asyncio.Event,
) -> tuple[float, float, str]:
    """Measure HTTP round-trip latency and jitter against CDN edge."""
    rtts: list[float] = []
    server_used = "Cloudflare Edge"

    for url in _PING_URLS:
        if cancel.is_set():
            break
        try:
            for sample_idx in range(4):
                if cancel.is_set():
                    break
                t0 = time.perf_counter()
                resp = await client.get(url, timeout=3.0)
                if resp.status_code < 500:
                    rtt_ms = (time.perf_counter() - t0) * 1000.0
                    # Skip cold TLS handshake sample if we get subsequent warm samples
                    rtts.append(rtt_ms)
                    await ws_manager.broadcast(
                        "speedtest_progress",
                        {
                            "phase": "PING",
                            "progress_pct": 8 + (sample_idx + 1) * 4,
                            "gauge_value": round(rtt_ms, 1),
                            "ping_ms": round(rtt_ms, 1),
                        },
                    )
            if rtts:
                if "cloudflare" in url or "1.1.1.1" in url:
                    server_used = "Cloudflare Edge"
                else:
                    server_used = "Google Edge"
                break
        except Exception:  # noqa: BLE001
            rtts.clear()
            continue

    if not rtts:
        return 0.0, 0.0, "Offline"

    # Drop first cold-TLS sample if we have at least 3 samples for more accurate RTT
    warm_rtts = rtts[1:] if len(rtts) >= 3 else rtts
    avg_ping = round(sum(warm_rtts) / len(warm_rtts), 1)
    if len(warm_rtts) > 1:
        diffs = [abs(warm_rtts[i] - warm_rtts[i - 1]) for i in range(1, len(warm_rtts))]
        jitter = round(sum(diffs) / len(diffs), 1)
    else:
        jitter = 0.0
    return avg_ping, jitter, server_used


async def _measure_download_mbps(
    client: httpx.AsyncClient,
    cancel: asyncio.Event,
    duration_cap_s: float = 4.0,
) -> tuple[float, int]:
    """Stream real HTTP download payloads concurrently and measure throughput in Mbps."""
    total_bytes = 0
    start_time = time.perf_counter()
    last_emit = start_time
    lock = asyncio.Lock()

    async def _download_worker(url: str) -> None:
        nonlocal total_bytes, last_emit
        while not cancel.is_set() and (time.perf_counter() - start_time) < duration_cap_s:
            try:
                async with client.stream("GET", url, timeout=httpx.Timeout(8.0, connect=4.0)) as resp:
                    if resp.status_code >= 400:
                        return
                    async for chunk in resp.aiter_bytes(chunk_size=65536):
                        if cancel.is_set():
                            return
                        now = time.perf_counter()
                        elapsed = now - start_time
                        async with lock:
                            total_bytes += len(chunk)
                            cur_bytes = total_bytes
                            should_emit = (now - last_emit) >= 0.18
                            if should_emit:
                                last_emit = now
                        if should_emit and elapsed > 0.05:
                            mbps = round((cur_bytes * 8.0) / (elapsed * 1_000_000.0), 2)
                            pct = min(64, 25 + int((elapsed / duration_cap_s) * 39))
                            await ws_manager.broadcast(
                                "speedtest_progress",
                                {
                                    "phase": "DOWNLOAD",
                                    "progress_pct": pct,
                                    "gauge_value": mbps,
                                    "download_mbps": mbps,
                                },
                            )
                        if elapsed >= duration_cap_s:
                            return
            except Exception:  # noqa: BLE001
                return

    for url in _DOWNLOAD_URLS:
        if cancel.is_set():
            break
        total_bytes = 0
        start_time = time.perf_counter()
        last_emit = start_time
        await asyncio.gather(_download_worker(url), _download_worker(url))
        elapsed = max(time.perf_counter() - start_time, 0.05)
        if total_bytes > 0:
            final_mbps = round((total_bytes * 8.0) / (elapsed * 1_000_000.0), 2)
            return final_mbps, total_bytes

    return 0.0, 0


async def _measure_upload_mbps(
    client: httpx.AsyncClient,
    cancel: asyncio.Event,
    duration_cap_s: float = 4.0,
) -> tuple[float, int]:
    """Upload real HTTP POST payloads and measure throughput in Mbps."""
    # Pre-generate a reusable 64KB chunk to avoid CPU overhead during upload
    chunk_64k = os.urandom(65536)
    total_bytes = 0
    start_time = time.perf_counter()
    last_emit = start_time
    lock = asyncio.Lock()

    async def _upload_stream(target_chunks: int):
        nonlocal total_bytes, last_emit
        for _ in range(target_chunks):
            if cancel.is_set() or (time.perf_counter() - start_time) >= duration_cap_s:
                break
            yield chunk_64k
            now = time.perf_counter()
            elapsed = now - start_time
            async with lock:
                total_bytes += len(chunk_64k)
                cur_bytes = total_bytes
                should_emit = (now - last_emit) >= 0.18
                if should_emit:
                    last_emit = now
            if should_emit and elapsed > 0.05:
                mbps = round((cur_bytes * 8.0) / (elapsed * 1_000_000.0), 2)
                pct = min(98, 65 + int((elapsed / duration_cap_s) * 33))
                await ws_manager.broadcast(
                    "speedtest_progress",
                    {
                        "phase": "UPLOAD",
                        "progress_pct": pct,
                        "gauge_value": mbps,
                        "upload_mbps": mbps,
                    },
                )

    for idx, url in enumerate(_UPLOAD_URLS):
        if cancel.is_set():
            break
        total_bytes = 0
        start_time = time.perf_counter()
        last_emit = start_time
        # Cloudflare __up handles large uploads; httpbin fallback uses smaller payload
        chunks_per_req = 48 if idx == 0 else 8  # 3 MB vs 512 KB per request
        succeeded = False

        while not cancel.is_set() and (time.perf_counter() - start_time) < duration_cap_s:
            try:
                resp = await client.post(
                    url,
                    content=_upload_stream(chunks_per_req),
                    headers={"Content-Type": "application/octet-stream"},
                    timeout=httpx.Timeout(8.0, connect=4.0),
                )
                if resp.status_code < 400:
                    succeeded = True
                else:
                    break
            except Exception:  # noqa: BLE001
                break

        elapsed = max(time.perf_counter() - start_time, 0.05)
        if succeeded and total_bytes > 0:
            final_mbps = round((total_bytes * 8.0) / (elapsed * 1_000_000.0), 2)
            return final_mbps, total_bytes

    return 0.0, 0


async def run_real_speedtest() -> dict[str, Any]:
    """Run a full Ping + Download + Upload speed test and stream progress over WebSocket."""
    global _cancel_event

    # Cancel any previous run cleanly
    if _cancel_event is not None:
        _cancel_event.set()
    cancel = asyncio.Event()
    _cancel_event = cancel

    await ws_manager.broadcast(
        "speedtest_progress",
        {
            "phase": "PING",
            "progress_pct": 5,
            "gauge_value": 0,
            "download_mbps": 0,
            "upload_mbps": 0,
        },
    )

    headers = {
        "User-Agent": "NetPulse-NOC/1.0",
        "Cache-Control": "no-cache",
    }

    async with httpx.AsyncClient(headers=headers, follow_redirects=True) as client:
        ping_ms, jitter_ms, server_name = await _measure_http_ping(client, cancel)

        download_mbps = 0.0
        download_bytes = 0
        if not cancel.is_set():
            await ws_manager.broadcast(
                "speedtest_progress",
                {
                    "phase": "DOWNLOAD",
                    "progress_pct": 25,
                    "gauge_value": 0,
                    "ping_ms": ping_ms,
                    "jitter_ms": jitter_ms,
                },
            )
            download_mbps, download_bytes = await _measure_download_mbps(client, cancel)

        upload_mbps = 0.0
        upload_bytes = 0
        if not cancel.is_set():
            await ws_manager.broadcast(
                "speedtest_progress",
                {
                    "phase": "UPLOAD",
                    "progress_pct": 65,
                    "gauge_value": 0,
                    "download_mbps": download_mbps,
                    "ping_ms": ping_ms,
                    "jitter_ms": jitter_ms,
                },
            )
            upload_mbps, upload_bytes = await _measure_upload_mbps(client, cancel)

    cancelled = cancel.is_set()
    if _cancel_event is cancel:
        _cancel_event = None

    result = {
        "status": "CANCELLED" if cancelled else ("COMPLETE" if (download_mbps > 0 or upload_mbps > 0) else "OFFLINE"),
        "download_mbps": download_mbps,
        "upload_mbps": upload_mbps,
        "ping_ms": ping_ms,
        "jitter_ms": jitter_ms,
        "download_bytes": download_bytes,
        "upload_bytes": upload_bytes,
        "server_name": server_name,
        "tested_at": datetime.now(timezone.utc).isoformat(),
    }

    if not cancelled:
        await ws_manager.broadcast(
            "speedtest_progress",
            {
                "phase": "COMPLETE",
                "progress_pct": 100,
                "gauge_value": download_mbps,
                "download_mbps": download_mbps,
                "upload_mbps": upload_mbps,
                "ping_ms": ping_ms,
                "jitter_ms": jitter_ms,
                "server_name": server_name,
            },
        )

    return result
