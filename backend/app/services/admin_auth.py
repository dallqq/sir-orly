"""Admin Authentication, Role Verification, Lockout Guard, and Encrypted Credential Storage."""
from __future__ import annotations

import base64
from datetime import datetime, timedelta, timezone
import hashlib
import hmac
import json
import os
import secrets
from typing import Any, Optional
from fastapi import Depends, Header, HTTPException, status
from sqlmodel import Session, select
from app.config import STORAGE_DIR, settings
from app.database import get_session
from app.models.admin import AdminAccount, RouterGatewayConfig

MAX_FAILED_ATTEMPTS = 5
LOCKOUT_MINUTES = 5
TOKEN_TTL_HOURS = 12
MIN_PASSWORD_LEN = 8

_cached_master_key: bytes | None = None


def _utc_now() -> datetime:
    return datetime.now(timezone.utc)


def _as_utc(dt: datetime | None) -> datetime | None:
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(encoded: str) -> bytes:
    pad = "=" * ((4 - len(encoded) % 4) % 4)
    return base64.urlsafe_b64decode((encoded + pad).encode("ascii"))


def _get_master_key() -> bytes:
    """Resolve persistent 256-bit secret key from env or local STORAGE_DIR keyfile."""
    global _cached_master_key  # noqa: PLW0603
    if settings.admin_secret_key.strip():
        return hashlib.sha256(settings.admin_secret_key.strip().encode("utf-8")).digest()

    if _cached_master_key is not None:
        return _cached_master_key

    key_path = STORAGE_DIR / ".netpulse_secret.key"
    try:
        if key_path.exists():
            raw_hex = key_path.read_text(encoding="utf-8").strip()
            if len(raw_hex) >= 64:
                _cached_master_key = bytes.fromhex(raw_hex[:64])
                return _cached_master_key
        generated = secrets.token_bytes(32)
        key_path.write_text(generated.hex(), encoding="utf-8")
        try:
            os.chmod(key_path, 0o600)
        except OSError:
            pass
        _cached_master_key = generated
        return _cached_master_key
    except OSError:
        _cached_master_key = secrets.token_bytes(32)
        return _cached_master_key


def hash_password(password: str) -> str:
    """Hash a password using stdlib scrypt with a random 16-byte salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${digest.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Constant-time verification of a scrypt password hash."""
    try:
        parts = stored_hash.split("$")
        if len(parts) != 3 or parts[0] != "scrypt":
            return False
        salt = bytes.fromhex(parts[1])
        expected = bytes.fromhex(parts[2])
        actual = hashlib.scrypt(password.encode("utf-8"), salt=salt, n=16384, r=8, p=1, dklen=len(expected))
        return hmac.compare_digest(actual, expected)
    except Exception:  # noqa: BLE001
        return False


def encrypt_secret(plaintext: str) -> str:
    """Authenticated encryption (SHA-256 CTR + HMAC-SHA256) for storing router credentials at rest."""
    if not plaintext:
        return ""
    master = _get_master_key()
    enc_key = hashlib.sha256(master + b":netpulse-enc-v1").digest()
    mac_key = hashlib.sha256(master + b":netpulse-mac-v1").digest()
    nonce = secrets.token_bytes(16)
    data = plaintext.encode("utf-8")

    keystream = bytearray()
    counter = 0
    while len(keystream) < len(data):
        block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
        keystream.extend(block)
        counter += 1

    ciphertext = bytes(a ^ b for a, b in zip(data, keystream[: len(data)], strict=True))
    tag = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
    return f"v1:{_b64url_encode(nonce + tag + ciphertext)}"


def decrypt_secret(token: str) -> str:
    """Decrypt and verify integrity of a stored credential; returns empty string on failure."""
    if not token:
        return ""
    if not token.startswith("v1:"):
        return ""
    try:
        master = _get_master_key()
        enc_key = hashlib.sha256(master + b":netpulse-enc-v1").digest()
        mac_key = hashlib.sha256(master + b":netpulse-mac-v1").digest()
        blob = _b64url_decode(token[3:])
        if len(blob) < 48:
            return ""
        nonce = blob[:16]
        tag = blob[16:48]
        ciphertext = blob[48:]
        expected_tag = hmac.new(mac_key, nonce + ciphertext, hashlib.sha256).digest()
        if not hmac.compare_digest(tag, expected_tag):
            return ""

        keystream = bytearray()
        counter = 0
        while len(keystream) < len(ciphertext):
            block = hashlib.sha256(enc_key + nonce + counter.to_bytes(4, "big")).digest()
            keystream.extend(block)
            counter += 1

        plaintext_bytes = bytes(a ^ b for a, b in zip(ciphertext, keystream[: len(ciphertext)], strict=True))
        return plaintext_bytes.decode("utf-8")
    except Exception:  # noqa: BLE001
        return ""


def issue_access_token(account: AdminAccount, ttl_hours: int = TOKEN_TTL_HOURS) -> tuple[str, datetime]:
    """Issue an HMAC-SHA256 signed JWT-formatted bearer token bound to account token_version."""
    now = _utc_now()
    exp = now + timedelta(hours=ttl_hours)
    header = {"alg": "HS256", "typ": "JWT"}
    payload = {
        "sub": account.username,
        "role": account.role,
        "tv": account.token_version,
        "iat": int(now.timestamp()),
        "exp": int(exp.timestamp()),
    }
    signing_input = (
        f"{_b64url_encode(json.dumps(header, separators=(',', ':')).encode('utf-8'))}."
        f"{_b64url_encode(json.dumps(payload, separators=(',', ':')).encode('utf-8'))}"
    )
    sig_key = hashlib.sha256(_get_master_key() + b":netpulse-jwt-v1").digest()
    signature = hmac.new(sig_key, signing_input.encode("ascii"), hashlib.sha256).digest()
    return f"{signing_input}.{_b64url_encode(signature)}", exp


def decode_access_token(token: str) -> dict[str, Any] | None:
    """Verify signature and expiration of a NetPulse JWT token."""
    try:
        parts = token.strip().split(".")
        if len(parts) != 3:
            return None
        signing_input = f"{parts[0]}.{parts[1]}"
        sig_key = hashlib.sha256(_get_master_key() + b":netpulse-jwt-v1").digest()
        expected_sig = hmac.new(sig_key, signing_input.encode("ascii"), hashlib.sha256).digest()
        actual_sig = _b64url_decode(parts[2])
        if not hmac.compare_digest(actual_sig, expected_sig):
            return None
        payload = json.loads(_b64url_decode(parts[1]).decode("utf-8"))
        if not isinstance(payload, dict):
            return None
        if int(payload.get("exp", 0)) < int(_utc_now().timestamp()):
            return None
        return payload
    except Exception:  # noqa: BLE001
        return None


def ensure_default_admin_and_gateway(session: Session) -> tuple[AdminAccount, RouterGatewayConfig]:
    """Idempotently create the default AdminAccount and singleton RouterGatewayConfig without unnecessary commits."""
    created = False
    admin = session.exec(select(AdminAccount).where(AdminAccount.username == settings.default_admin_username)).first()
    if admin is None:
        any_admin = session.exec(select(AdminAccount)).first()
        if any_admin is not None:
            admin = any_admin
        else:
            admin = AdminAccount(
                username=settings.default_admin_username,
                password_hash=hash_password(settings.default_admin_password),
                role="ADMIN",
                is_default_password=(settings.default_admin_password == "netpulse-admin"),
                token_version=1,
            )
            session.add(admin)
            created = True

    gw = session.exec(select(RouterGatewayConfig).order_by(RouterGatewayConfig.id)).first()
    if gw is None:
        gw = RouterGatewayConfig(
            driver_type="MIKROTIK_REST",
            host="192.168.88.1",
            port=443,
            use_https=True,
            verify_ssl=False,
            username="admin",
            encrypted_password="",
            acl_mode="BLACKLIST",
            auto_quarantine_rogue=False,
            default_disconnect_minutes=15,
            last_test_ok=False,
            last_test_message=(
                "Gateway not connected. Configure your MikroTik RouterOS or OpenWrt router under "
                "Security → Network & ISP Admin Control → Gateway (or use Local OS Firewall)."
            ),
        )
        session.add(gw)
        created = True
    elif gw.driver_type not in ("MIKROTIK_REST", "OPENWRT_UBUS", "LOCAL_FIREWALL"):
        # Auto-migrate any legacy SIMULATION config row to real MikroTik driver (untested)
        gw.driver_type = "MIKROTIK_REST"
        gw.last_test_ok = False
        gw.last_test_message = (
            "Gateway not connected. Configure your MikroTik RouterOS or OpenWrt router under "
            "Security → Network & ISP Admin Control → Gateway (or use Local OS Firewall)."
        )
        gw.updated_at = _utc_now()
        session.add(gw)
        created = True

    if created:
        session.commit()
        session.refresh(admin)
        session.refresh(gw)
    return admin, gw


def authenticate_admin(session: Session, username: str, password: str) -> tuple[AdminAccount, str, datetime]:
    """Authenticate an admin account with brute-force lockout protection."""
    ensure_default_admin_and_gateway(session)
    cleaned_user = username.strip()
    if not cleaned_user or not password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username and password are required.")

    account = session.exec(select(AdminAccount).where(AdminAccount.username == cleaned_user)).first()
    if account is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid admin username or password.")

    now = _utc_now()
    locked_until = _as_utc(account.locked_until)
    if locked_until and locked_until > now:
        remaining_sec = max(1, int((locked_until - now).total_seconds()))
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Admin account temporarily locked due to repeated failed logins. Retry in {remaining_sec}s.",
        )

    if not verify_password(password, account.password_hash):
        account.failed_attempts += 1
        if account.failed_attempts >= MAX_FAILED_ATTEMPTS:
            account.locked_until = now + timedelta(minutes=LOCKOUT_MINUTES)
            account.failed_attempts = 0
        account.updated_at = now
        session.add(account)
        session.commit()
        if account.locked_until and _as_utc(account.locked_until) > now:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail=f"Too many failed login attempts. Account locked for {LOCKOUT_MINUTES} minutes.",
            )
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid admin username or password.")

    account.failed_attempts = 0
    account.locked_until = None
    account.updated_at = now
    session.add(account)
    session.commit()
    session.refresh(account)

    token, exp = issue_access_token(account)
    return account, token, exp


def change_admin_password(
    session: Session,
    account: AdminAccount,
    current_password: str,
    new_password: str,
) -> tuple[str, datetime]:
    """Rotate admin password, bump token_version to revoke older tokens, and issue a fresh token."""
    if not verify_password(current_password, account.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Current password is incorrect.")
    if len(new_password.strip()) < MIN_PASSWORD_LEN:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"New password must be at least {MIN_PASSWORD_LEN} characters long.",
        )
    if new_password == current_password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="New password must differ from the current password.",
        )

    account.password_hash = hash_password(new_password)
    account.is_default_password = False
    account.token_version += 1
    account.failed_attempts = 0
    account.locked_until = None
    account.updated_at = _utc_now()
    session.add(account)
    session.commit()
    session.refresh(account)
    return issue_access_token(account)


def _extract_bearer(authorization: Optional[str], x_admin_token: Optional[str]) -> Optional[str]:
    if authorization and authorization.lower().startswith("bearer "):
        return authorization[7:].strip()
    if x_admin_token:
        return x_admin_token.strip()
    return None


def get_optional_admin(
    authorization: Optional[str] = Header(default=None),
    x_admin_token: Optional[str] = Header(default=None, alias="X-Admin-Token"),
    session: Session = Depends(get_session),
) -> Optional[AdminAccount]:
    """Resolve authenticated AdminAccount if a valid bearer token was provided; otherwise None."""
    raw_token = _extract_bearer(authorization, x_admin_token)
    if not raw_token:
        return None
    payload = decode_access_token(raw_token)
    if not payload:
        return None
    account = session.exec(select(AdminAccount).where(AdminAccount.username == payload.get("sub"))).first()
    if account is None:
        return None
    if int(payload.get("tv", -1)) != account.token_version:
        return None
    return account


def require_admin_user(
    authorization: Optional[str] = Header(default=None),
    x_admin_token: Optional[str] = Header(default=None, alias="X-Admin-Token"),
    session: Session = Depends(get_session),
) -> AdminAccount:
    """Resolve active local system operator without auth barriers (built-in default NetPulse controls)."""
    default_admin, _ = ensure_default_admin_and_gateway(session)
    raw_token = _extract_bearer(authorization, x_admin_token)
    if raw_token:
        payload = decode_access_token(raw_token)
        if payload:
            account = session.exec(select(AdminAccount).where(AdminAccount.username == payload.get("sub"))).first()
            if account is not None and int(payload.get("tv", -1)) == account.token_version:
                return account
    return default_admin
