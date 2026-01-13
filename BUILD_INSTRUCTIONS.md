# Building APK for Emicon Microfinance App

## Two Ways to Build

### Method 1: Local Build (Traditional Android/Gradle) ⚡
Build APKs on your local machine using Gradle - **Recommended for development**

**Quick Start:**
```bash
# Setup (first time only)
./scripts/setup-local-build.sh

# Build release APK
npm run build:android:local
```

**Full Guide:** See [BUILD_ANDROID_LOCAL.md](./BUILD_ANDROID_LOCAL.md)

**Pros:**
- ✅ Fast builds (no cloud wait time)
- ✅ Full control over build process
- ✅ Works offline
- ✅ Free (no EAS build minutes)

**Cons:**
- ❌ Requires Android SDK setup
- ❌ Requires local machine setup

---

### Method 2: EAS Build (Cloud) ☁️
Build APKs on Expo's cloud servers

**Prerequisites:**
- EAS CLI is installed globally (`npm install -g eas-cli`)
- You are logged in to Expo (`eas login`)
- The project is configured with EAS

**Quick Build Steps:**

#### Option A: Interactive Build
1. Configure the EAS project (if not already done):
   ```bash
   eas build:configure
   ```
   When prompted, confirm to use the existing project: `@katende/emicon-microfinance`

2. Build the APK:
   ```bash
   eas build --platform android --profile preview
   ```

#### Option B: Non-Interactive Build
If the project is already configured:
```bash
eas build --platform android --profile preview --non-interactive
```

**Pros:**
- ✅ No local setup required
- ✅ Consistent build environment
- ✅ Works on any machine

**Cons:**
- ❌ Requires internet connection
- ❌ Build time limits on free tier
- ❌ Slower (cloud build time)

## Build Profiles

The app has three build profiles configured in `eas.json`:

1. **development** - Development build with development client
2. **preview** - Preview build (APK) for internal testing
3. **production** - Production build (APK)

## Build Configuration

- **Package Name**: `com.emicon.microfinance`
- **Version Code**: 1
- **Version**: 1.0.0
- **Build Type**: APK (Android Application Package)

## After Build

Once the build completes:
1. You'll receive a download link via email
2. Download the APK file
3. Install it on Android devices for testing
4. Share the download link with testers

## Troubleshooting

If you encounter issues:
1. Make sure you're logged in: `eas whoami`
2. Check project configuration: `eas project:info`
3. Verify app.json has correct package name and version
4. Check EAS build status: `eas build:list`

## Notes

- The first build may take 10-20 minutes
- Subsequent builds are usually faster
- Builds are processed on Expo's servers
- You can check build status on: https://expo.dev/accounts/katende/projects/emicon-microfinance/builds

