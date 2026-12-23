# Security Policy — PixelReveal Studio

## Supported Versions

| Version | Supported |
| --- | :---: |
| `1.0.x` | Yes |
| `< 1.0.0` | No |

## Security Architecture

- **Zero backend attack surface:** PixelReveal Studio is a purely static client-side web application with no server endpoints, databases, authentication tokens, or API keys.
- **Zero runtime external requests:** All code and assets are bundled locally; only `mp4-muxer` (MIT) is used at runtime.
- **Strict input handling:** Uploaded files are decoded strictly by browser media decoders (`createImageBitmap`, `AudioContext.decodeAudioData`) and validated before processing. Recipe imports parse strictly validated JSON fields without `eval` or HTML injection (`innerHTML` is never used with user-supplied text).
- **No persistent storage of sensitive media:** Photos and audio are never persisted to disk, cookies, `localStorage`, or `IndexedDB`.

## Reporting a Vulnerability

If you discover a security or privacy vulnerability (such as unintended external requests, XSS in user-supplied text/recipes, or media leakage):

1. Do **not** open a public issue containing exploit details or sensitive data.
2. Report privately via GitHub Security Advisories on the repository (`Security → Advisories → Report a vulnerability`), or contact the maintainer (`buildwithtime`) through GitHub profile messaging.
3. Include a concise description, reproduction steps, affected version/browser, and suggested mitigation if available.

We aim to acknowledge reports within 7 days and publish a patch release once verified.
