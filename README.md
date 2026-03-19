# AesGcmLab 🔐

A React Native CLI mini-lab for learning **AES-256-GCM** encryption hands-on.

## What it demonstrates

| Step | What you see |
|------|-------------|
| Key Generation | Random 256-bit key or PBKDF2-derived from passphrase |
| Encryption | Ciphertext (hex) + IV (12 bytes) + Auth Tag (16 bytes) |
| Decryption | Plaintext + integrity verification result |
| Tamper Test | Flip one byte → auth tag mismatch → GCM integrity proven |

## Libraries used

| Library | Role |
|---------|------|
| `react-native-quick-crypto` | Primary engine — native C++/JSI, true AES-256-GCM |
| `crypto-js` | Fallback engine — pure JS (AES-CTR + HMAC-SHA256 auth tag) |

> **Note on the fallback**: `crypto-js` has no native GCM mode. The fallback
> uses AES-CTR (same keystream as GCM) + HMAC-SHA256 as an authentication tag,
> which provides equivalent Authenticated Encryption in software. For production
> always use `react-native-quick-crypto`.

## Installation

```bash
# 1. Install dependencies
yarn add react-native-quick-crypto react-native-nitro-modules react-native-quick-base64 crypto-js
yarn add --dev @types/crypto-js

# 2. iOS: install pods
cd ios && pod install && cd ..

# 3. Start the app
yarn start
yarn android   # or yarn ios
```

## File structure

```
AesGcmLab/
├── App.tsx                          ← entry point (calls install())
└── src/
    ├── crypto/
    │   └── aesGcm.ts                ← all crypto logic (encrypt / decrypt / keygen)
    ├── components/
    │   ├── CryptoCard.tsx           ← reusable display card
    │   └── StepDivider.tsx          ← pipeline step separator
    ├── screens/
    │   └── AesGcmScreen.tsx         ← main lab UI
    └── theme/
        └── index.ts                 ← design tokens (colors, spacing)
```

## Key concepts

### AES-256-GCM
- **AES** = block cipher (128-bit blocks)
- **256** = key length (256 bits = 32 bytes)
- **GCM** = Galois/Counter Mode — authenticated encryption
  - Provides both *confidentiality* and *integrity*
  - Generates an **Auth Tag** that detects any tampering
  - Uses a 96-bit **IV/Nonce** (never reuse the same IV with the same key!)

### Why GCM > CBC?
| Feature | CBC | GCM |
|---------|-----|-----|
| Confidentiality | ✓ | ✓ |
| Integrity check | ✗ (needs HMAC) | ✓ (built-in tag) |
| Padding required | ✓ (PKCS7) | ✗ |
| Parallelizable | ✗ | ✓ |

### Tamper Test
The **⚠ Tamper Test** button flips one byte of the ciphertext before decrypting.
With true GCM (`quick-crypto`), the auth tag check will fail immediately.
This proves that GCM **detects ciphertext modification** — a core security property.