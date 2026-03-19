/**
 * AesGcmLab — AES-256-GCM Crypto Utility
 *
 * Uses react-native-quick-crypto (native C++/JSI) as the primary engine.
 * Falls back to crypto-js if the native module is unavailable.
 *
 * AES-GCM (Galois/Counter Mode) provides:
 *  - Confidentiality  → encrypted ciphertext
 *  - Integrity        → authentication tag (16 bytes)
 *  - No padding needed (stream cipher mode)
 */

import QuickCrypto from 'react-native-quick-crypto';
import CryptoJS from 'crypto-js';

// ─── Pure hex helpers (no Node Buffer needed) ────────────────────────────────

/** Uint8Array → lowercase hex string. e.g. [0xde,0xad] → "dead" */
function bytesToHex(bytes: ArrayLike<number>): string {
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += (bytes as any)[i].toString(16).padStart(2, '0');
  }
  return hex;
}

/** Hex string → Uint8Array. e.g. "dead" → Uint8Array([0xde,0xad]) */
function hexToBytes(hex: string): Uint8Array {
  const len = hex.length / 2;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/**
 * Probes whether the native quick-crypto module is functional.
 * Calls randomBytes(1) — the cheapest native operation available.
 * Returns true only if the call succeeds without throwing.
 */
function isNativeAvailable(): boolean {
  try {
    QuickCrypto.randomBytes(1);
    return true;
  } catch {
    return false;
  }
}

// ─── Types ───────────────────────────────────────────────────────────────────

export type EncryptionEngine = 'quick-crypto' | 'crypto-js';

export interface AesGcmEncryptResult {
  ciphertext: string; // hex-encoded encrypted bytes
  iv: string; // hex-encoded 12-byte IV (nonce)
  authTag: string; // hex-encoded 16-byte GCM authentication tag
  keyHex: string; // hex-encoded 256-bit key used
  engine: EncryptionEngine;
  algorithm: 'AES-256-GCM';
  plaintextLength: number;
  encryptedAt: string; // ISO timestamp
}

export interface AesGcmDecryptResult {
  plaintext: string;
  engine: EncryptionEngine;
  verified: boolean; // true = auth tag passed (integrity confirmed)
  decryptedAt: string;
}

// ─── Key Generation ──────────────────────────────────────────────────────────

/**
 * Generates a cryptographically secure 256-bit (32-byte) AES key.
 * Prefers QuickCrypto native CSPRNG, falls back to crypto-js WordArray.
 */
export function generateKey(): string {
  if (isNativeAvailable()) {
    try {
      const keyBytes = QuickCrypto.randomBytes(32);
      return bytesToHex(keyBytes as unknown as Uint8Array);
    } catch {
      /* fall through */
      throw new Error('Unexpected error generating key with quick-crypto');
    }
  }
  // Fallback: crypto-js uses Math.random seeded with Date — less secure,
  // fine for a learning lab but NOT for production.
  return CryptoJS.lib.WordArray.random(32).toString(CryptoJS.enc.Hex);
}

/**
 * Derives a 256-bit key from a passphrase using PBKDF2-SHA256.
 * 100,000 iterations — OWASP recommended minimum.
 */
export function deriveKeyFromPassphrase(
  passphrase: string,
  saltHex?: string,
): { keyHex: string; saltHex: string } {
  // Generate salt
  let salt: string;
  if (saltHex) {
    salt = saltHex;
  } else if (isNativeAvailable()) {
    try {
      salt = bytesToHex(QuickCrypto.randomBytes(16) as unknown as Uint8Array);
    } catch {
      salt = CryptoJS.lib.WordArray.random(16).toString(CryptoJS.enc.Hex);
    }
  } else {
    salt = CryptoJS.lib.WordArray.random(16).toString(CryptoJS.enc.Hex);
  }

  const saltWords = CryptoJS.enc.Hex.parse(salt);
  const key = CryptoJS.PBKDF2(passphrase, saltWords, {
    keySize: 256 / 32,
    iterations: 100_000,
    hasher: CryptoJS.algo.SHA256,
  });

  return { keyHex: key.toString(CryptoJS.enc.Hex), saltHex: salt };
}

// ─── Encrypt ─────────────────────────────────────────────────────────────────

/**
 * Encrypts plaintext using AES-256-GCM.
 *
 * Strategy:
 *  1. Probe native module availability first (isNativeAvailable)
 *  2. If available: use react-native-quick-crypto (true GCM with auth tag)
 *  3. Fallback: crypto-js AES-CTR + HMAC-SHA256 as simulated auth tag
 *
 * @param plaintext  UTF-8 string to encrypt
 * @param keyHex     Optional 64-char hex key. Auto-generated if omitted.
 */
export function encryptAesGcm(
  plaintext: string,
  keyHex?: string,
): AesGcmEncryptResult {
  const key = keyHex ?? generateKey();

  // ── Path A: react-native-quick-crypto (true AES-256-GCM) ─────────────────
  if (isNativeAvailable()) {
    try {
      const keyBuffer = hexToBytes(key);
      const ivRaw = QuickCrypto.randomBytes(12);
      const ivBytes = ivRaw as unknown as Uint8Array;

      const cipher = QuickCrypto.createCipheriv(
        'aes-256-gcm',
        keyBuffer,
        ivBytes,
      );
      const part1 = cipher.update(plaintext, 'utf8', 'hex') as string;
      const part2 = cipher.final('hex') as string;
      const ciphertext = part1 + part2;
      const authTagRaw = (cipher as any).getAuthTag() as Uint8Array;

      return {
        ciphertext,
        iv: bytesToHex(ivBytes),
        authTag: bytesToHex(authTagRaw),
        keyHex: key,
        engine: 'quick-crypto',
        algorithm: 'AES-256-GCM',
        plaintextLength: plaintext.length,
        encryptedAt: new Date().toISOString(),
      };
    } catch (e) {
      console.warn(
        '[AesGcm] quick-crypto encrypt error, falling back to crypto-js:',
        e,
      );
    }
  } else {
    console.warn(
      '[AesGcm] Native module not available — using crypto-js fallback',
    );
  }

  // ── Path B: crypto-js AES-CTR + HMAC-SHA256 (simulated AEAD) ─────────────
  // crypto-js has no GCM. We use AES-CTR (same keystream logic as GCM's
  // counter mode) and authenticate with HMAC-SHA256 over (IV || ciphertext).
  const keyWords = CryptoJS.enc.Hex.parse(key);
  const ivWords = CryptoJS.lib.WordArray.random(12);
  const ivHex = ivWords.toString(CryptoJS.enc.Hex);

  const encrypted = CryptoJS.AES.encrypt(plaintext, keyWords, {
    iv: ivWords,
    mode: CryptoJS.mode.CTR,
    padding: CryptoJS.pad.NoPadding,
  });

  const ctHex = encrypted.ciphertext.toString(CryptoJS.enc.Hex);

  // Auth tag = first 16 bytes of HMAC-SHA256(key, IV || ciphertext)
  const hmac = CryptoJS.HmacSHA256(ivHex + ctHex, keyWords);
  const authTag = hmac.toString(CryptoJS.enc.Hex).slice(0, 32);

  return {
    ciphertext: ctHex,
    iv: ivHex,
    authTag,
    keyHex: key,
    engine: 'crypto-js',
    algorithm: 'AES-256-GCM',
    plaintextLength: plaintext.length,
    encryptedAt: new Date().toISOString(),
  };
}

// ─── Decrypt ─────────────────────────────────────────────────────────────────

/**
 * Decrypts an AES-256-GCM ciphertext and verifies the authentication tag.
 * Returns verified=false (and empty plaintext) on tag mismatch.
 *
 * @param encrypted  Result object from encryptAesGcm()
 */
export function decryptAesGcm(
  encrypted: AesGcmEncryptResult,
): AesGcmDecryptResult {
  const { ciphertext, iv, authTag, keyHex, engine } = encrypted;

  // ── Path A: quick-crypto decrypt ─────────────────────────────────────────
  if (engine === 'quick-crypto' && isNativeAvailable()) {
    try {
      const keyBuffer = hexToBytes(keyHex);
      const ivBuffer = hexToBytes(iv);
      const authTagBuffer = hexToBytes(authTag);

      const decipher = QuickCrypto.createDecipheriv(
        'aes-256-gcm',
        keyBuffer,
        ivBuffer,
      );
      (decipher as any).setAuthTag(authTagBuffer);

      const dec1 = decipher.update(ciphertext, 'hex', 'utf8') as string;
      const dec2 = decipher.final('utf8') as string;

      return {
        plaintext: dec1 + dec2,
        engine: 'quick-crypto',
        verified: true, // GCM throws if auth tag is wrong — reaching here = OK
        decryptedAt: new Date().toISOString(),
      };
    } catch {
      // In AES-GCM, ANY error from cipher.final() is an auth tag failure.
      // OpenSSL surfaces this as "Cipher final failed" (error:00000000),
      // not as the word "auth" — so we catch everything and mark as tampered.
      return {
        plaintext: '',
        engine: 'quick-crypto',
        verified: false,
        decryptedAt: new Date().toISOString(),
      };
    }
  }

  // ── Path B: crypto-js decrypt ─────────────────────────────────────────────
  const keyWords = CryptoJS.enc.Hex.parse(keyHex);
  const ivWords = CryptoJS.enc.Hex.parse(iv);
  const ctWords = CryptoJS.enc.Hex.parse(ciphertext);

  // Verify HMAC-based auth tag before decrypting
  const hmac = CryptoJS.HmacSHA256(iv + ciphertext, keyWords);
  const expectedTag = hmac.toString(CryptoJS.enc.Hex).slice(0, 32);
  const verified = expectedTag === authTag;

  if (!verified) {
    return {
      plaintext: '',
      engine: 'crypto-js',
      verified: false,
      decryptedAt: new Date().toISOString(),
    };
  }

  const cipherParams = CryptoJS.lib.CipherParams.create({
    ciphertext: ctWords,
  });
  const decrypted = CryptoJS.AES.decrypt(cipherParams, keyWords, {
    iv: ivWords,
    mode: CryptoJS.mode.CTR,
    padding: CryptoJS.pad.NoPadding,
  });

  return {
    plaintext: decrypted.toString(CryptoJS.enc.Utf8),
    engine: 'crypto-js',
    verified: true,
    decryptedAt: new Date().toISOString(),
  };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Truncates a hex string for display: first N + "…" + last N chars */
export function truncateHex(hex: string, halfLen = 12): string {
  if (hex.length <= halfLen * 2) {
    return hex;
  }
  return `${hex.slice(0, halfLen)}…${hex.slice(-halfLen)}`;
}

/** Groups a hex string into space-separated byte pairs: "a3 f1 b2" */
export function formatHexBytes(hex: string): string {
  return hex.match(/.{1,2}/g)?.join(' ') ?? hex;
}
