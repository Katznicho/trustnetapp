# Local Build FAQ

## ❓ Do I Need Development Builds for Local Gradle Builds?

**No!** You don't need development builds for local Gradle builds.

## Understanding the Difference

### 🏗️ **Regular Local Builds** (What You Want)
**Purpose:** Build production/release APKs on your local machine

**Steps:**
1. Run `npx expo prebuild` to generate native folders
2. Build with Gradle: `npm run build:android:local`
3. Get your APK at `android/app/build/outputs/apk/release/app-release.apk`

**When to use:**
- ✅ Building release APKs for distribution
- ✅ Testing production builds locally
- ✅ Faster iteration during development
- ✅ Building without internet

**Setup:** Just need Android SDK and Java JDK

---

### 🔧 **Development Builds** (Different Purpose)
**Purpose:** Use Expo's development client with custom native code

**Steps:**
1. Build development client: `eas build --profile development`
2. Install on device
3. Run `expo start --dev-client` to connect

**When to use:**
- ✅ Testing with Expo development tools
- ✅ Using custom native modules during development
- ✅ Hot reload with native code changes
- ❌ NOT needed for regular APK builds

**Setup:** Requires EAS account and cloud build

---

## Quick Comparison

| Feature | Regular Local Build | Development Build |
|---------|-------------------|-------------------|
| **Purpose** | Build release APKs | Development with Expo tools |
| **Setup** | Android SDK + Java | EAS account + cloud build |
| **Speed** | Fast (local) | Slower (cloud) |
| **Cost** | Free | Uses EAS build minutes |
| **Output** | Production APK | Development client APK |
| **Use Case** | Distribution/testing | Active development |

---

## What You Actually Need

For **local Gradle builds**, you only need:

1. **Java JDK 17+**
   ```bash
   java -version
   ```

2. **Android SDK**
   ```bash
   export ANDROID_HOME=$HOME/Library/Android/sdk  # macOS
   export PATH=$PATH:$ANDROID_HOME/tools
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

3. **Generate native folders** (one time)
   ```bash
   npx expo prebuild
   ```

4. **Build APK**
   ```bash
   npm run build:android:local
   ```

That's it! No development builds needed.

---

## When Would You Need Development Builds?

You'd only need development builds if:

- ❌ You want to use Expo Go features with custom native code
- ❌ You're actively developing and need Expo's dev tools
- ❌ You're using custom native modules that need testing

**For your use case (building APKs locally), you don't need them!**

---

## Your Current Setup

Looking at your `eas.json`, you have a `development` profile configured, but you **don't need to use it** for local Gradle builds.

The `development` profile in `eas.json` is for:
- EAS cloud development builds
- Development client builds

It's **not required** for:
- ✅ Local Gradle builds
- ✅ Building release APKs locally
- ✅ Traditional Android development workflow

---

## Summary

**For local Gradle builds:**
1. ✅ Run `npx expo prebuild` (generates `android/` folder)
2. ✅ Run `npm run build:android:local` (builds APK)
3. ❌ **No development builds needed!**

**Development builds are optional** and only needed if you want Expo's development client features.

# Build release APK
npm run build:android:local

# Or build debug APK
npm run build:android:local:debug

