# Livina OpenLauncher Stage A — v3

This marker file triggers the isolated Stage A validation workflow after the signing-cache hardening commit.

The workflow must restore the already-cached fixed debug keystore. It must fail rather than generate a replacement signing key. It validates package ID, versionCode 3, minSdk 21, APK signature schemes v1/v2, and the armeabi-v7a ABI before publishing the artifact.
