# P2P Messenger (`p2p-privacy-chat`)

A local-first, serverless peer-to-peer encrypted messenger and voice/video calling app built with **Expo / React Native** and **Capacitor** for Android and Web.

> **Zero central servers · Zero phone numbers · End-to-end encrypted on your device**

[![Latest Release](https://img.shields.io/github/v/release/ruben-dsouza/p2p-privacy-chat?label=Download%20APK&color=5e8b7e)](https://github.com/ruben-dsouza/p2p-privacy-chat/releases/latest)
![TypeScript](https://img.shields.io/badge/TypeScript-87.7%25-5d7d9e)
![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20Web-3f6157)

---

## App Preview

| Chats & Floating Dock | E2E Encrypted Chat | Call History | Profile & Themes |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/chats-screen.svg" width="210" alt="Chats Screen"/> | <img src="docs/screenshots/chat-room.svg" width="210" alt="Encrypted Chat Room"/> | <img src="docs/screenshots/call-history.svg" width="210" alt="Call History"/> | <img src="docs/screenshots/profile-settings.svg" width="210" alt="Profile & Settings"/> |

---

## How It Works

Unlike traditional messengers that store accounts, contact graphs, and message queues on company servers, **P2P Messenger** runs an independent cryptographic node directly on your device:

1. **Self-Sovereign Identity (`Ed25519` + `X25519`):**
   - On first launch, your device generates a local **Ed25519** signing keypair and **X25519** key-exchange pair—no email, phone number, or central registration required.
   - Export or restore your identity anytime using a passphrase-encrypted backup file.
2. **Decentralized `@username` Discovery (`Nostr` Relays):**
   - Your signed public profile publishes to public Nostr relays so friends can find you by `@username` with one tap—or toggle **Public Directory** off and use **Incognito Knocks** to stay unlisted.
3. **Direct Encrypted Tunnels (`WebRTC` + `DTLS-SRTP`):**
   - Messages, files, voice notes, and live voice/video calls travel directly peer-to-peer over encrypted WebRTC data and media channels (`DTLS-SRTP`).
   - Verify peer authenticity out-of-band using your 12-word / hex **Safety Fingerprint**.
4. **Local-First Offline Outbox:**
   - If a peer is offline, outgoing messages are encrypted and queued locally on your device, delivering automatically the moment both apps come online.

---

## Key Features

- **End-to-End Encrypted Chats:** Text, photos, videos, voice notes, and document attachments (`up to 20 MB`) with delivery (`✓✓`) and read receipts.
- **Encrypted Voice & Video Calls:** Direct P2P audio and video calling with persistent local call history (`All` & `Missed` filters) and one-tap callbacks.
- **Custom Profile & Themes:** Customize your display name, `@username` handle, profile photo or avatar swatch, **Warm Stone Light** / **Charcoal Slate Dark** modes, and four muted accent palettes (*Sage Green*, *Dusty Rose*, *Steel Blue*, *Soft Brick*).
- **Android Background Keepalive:** Includes a native foreground service and notification bridge so active P2P tunnels and incoming calls stay responsive.

---

## Project Structure

```text
├── artifacts/p2p-messenger/   # Expo / React Native + Capacitor Android application
│   ├── app/                   # File-based routes (Chats, Call History, Contacts, Profile & Settings, Chat Room)
│   ├── components/            # Custom SVG icons, call overlay, audio player, and banners
│   ├── context/               # Local-first MessengerContext state & outbox sync
│   ├── lib/                   # Ed25519/X25519 crypto, Nostr directory, WebRTC transport & call manager
│   └── android/               # Native Capacitor Android wrapper & foreground service
└── .github/workflows/         # Automated Android APK & Web bundle release pipeline
```

---

## Running Locally & Building

### Prerequisites
- **Node.js 20+** and **pnpm**
- **Android Studio / JDK 17** (optional, for local APK builds)

### Start the Web App
```bash
pnpm install
pnpm --filter @workspace/p2p-messenger dev
```

### Build the Android APK
```bash
cd artifacts/p2p-messenger
pnpm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

Pre-built APKs are also generated automatically on every push to `main` in the [**Releases**](https://github.com/ruben-dsouza/p2p-privacy-chat/releases/latest) section.
