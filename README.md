# Open Slides

![Open Slides banner](docs/banner.svg)

[![Build](https://github.com/realpushpam/Open-Slides/actions/workflows/build.yml/badge.svg)](https://github.com/realpushpam/Open-Slides/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/realpushpam/Open-Slides)](https://github.com/realpushpam/Open-Slides/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/realpushpam/Open-Slides/total)](https://github.com/realpushpam/Open-Slides/releases)
![Platform](https://img.shields.io/badge/platform-Android%208.0%2B-3DDC84?logo=android&logoColor=white)
![Java](https://img.shields.io/badge/Java-17-orange)

A lightweight presentation editor for Android. The editor is a single HTML file running inside a native Java WebView.

## Features

- **Slides:** add (+ in the slide list), duplicate, delete, move up/down, slide sorter, speaker notes
- **Content:** text boxes, images, tables, shapes, lines, date, slide number
- **Editing:** fonts, styles, colours, alignment, lists, layers, undo/redo, image adjustments and background removal
- **Header & footer:** text, date, slide number, font, variant (Regular, Bold, Italic, Bold Italic), size and colour
- **Custom fonts:** `.ttf`, `.otf`, `.woff`, `.woff2`, one or many at once, or inside a `.zip`
- **Themes:** glass UI with Light, Dark or Auto mode and accent colours, including the wallpaper colour on Android 12+
- **Slide show:** transitions, tap or swipe to change slides, Back button to exit
- **Files:** save and open presentations as `.json`, print or export to PDF

## Requirements

- Android 8.0 (API 26) or newer
- An up-to-date Android System WebView
- Internet connection for icons and Google Fonts

## Install

Download `OpenSlides.apk` from the repository's **Releases** page and open it on your phone. Allow installation from unknown sources if Android asks.

## Build with GitHub Actions

Every push to `main` or `master` builds a signed APK and publishes a release.

1. Create a keystore with the alias `openslides`, using the same password for the store and the key:

   ```bash
   keytool -genkeypair -v -keystore key.jks -alias openslides \
     -keyalg RSA -keysize 2048 -validity 10000
   ```

2. Convert it to Base64:

   ```bash
   base64 -w 0 key.jks
   ```

3. In **Settings → Secrets and variables → Actions**, add:

   | Secret | Value |
   |---|---|
   | `KEYSTORE_BASE64` | Output of step 2 |
   | `KEYSTORE_PASSWORD` | Keystore password |

4. Push to `main`.

Keep `key.jks` backed up and never commit it. Updates must be signed with the same key.

## Build locally

You need JDK 17, the Android SDK (API 35) and Gradle 8.9.

```bash
gradle assembleDebug
```

The APK is written to `app/build/outputs/apk/debug/`.

## Project structure

```
app/
├── build.gradle
└── src/main/
    ├── AndroidManifest.xml
    ├── assets/index.html                      # Editor UI and logic
    ├── java/com/minilayout/app/MainActivity.java  # WebView and Android bridge
    └── res/                                   # App icon
.github/workflows/build.yml                    # Build and release
```
