# Livina Road Companion — OpenLauncher edition

This branch is an isolated development line for a second launcher based on the MIT-licensed
`dw2lam/openlauncher` project. It does not modify the `main` branch or the existing
`br.com.livinapainel` application.

## Source baseline

- Upstream: https://github.com/dw2lam/openlauncher
- Imported baseline supplied for this work: OpenLauncher 0.0.5 source archive.
- Preserve upstream MIT license notice and attribution in all redistributed source and binaries.
- Keep the upstream widget-grid implementation (drag, cell resize, add/remove) and sidebar.

## Compatibility contract

- Head unit target: Android 10 / API 29, 32-bit ARM userspace (`armv8l`).
- `minSdk = 21`; do not raise it.
- Include `armeabi-v7a` (or a universal APK); never arm64-only.
- Keep effects and transitions lightweight.
- Use a dedicated, fixed application ID, separate from `br.com.livinapainel`.
- All builds of this app must use the same signing key. Never commit signing material or print secrets.

## Planned staged delivery

A. Isolated package, Android 10 compatibility, stable signing, install alongside current launcher.
B. Portuguese-Brazilian UI and Livina home preset based on the supplied mockup.
C. Real embedded OpenStreetMap/osmdroid map and editable Livina maintenance widget.
D. Portuguese greeting using the device's pt-BR TTS only when available, with mute and cooldown.

No APK is considered delivered until a successful build artifact exists and its package metadata
and signing certificate have been verified.
