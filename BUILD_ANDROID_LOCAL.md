# Building APK Locally (Traditional Android Way)

This guide shows you how to build APKs using Gradle/Android Studio instead of Expo's EAS Build.

## Prerequisites

1. **Java Development Kit (JDK)** - Version 17 or higher
   ```bash
   # Check if installed
   java -version
   ```

2. **Android Studio** (optional but recommended)
   - Download from: https://developer.android.com/studio
   - Install Android SDK (API 33+ recommended)

3. **Android SDK** - Required for building
   ```bash
   # Set ANDROID_HOME environment variable
   export ANDROID_HOME=$HOME/Library/Android/sdk  # macOS
   # or
   export ANDROID_HOME=$HOME/Android/Sdk  # Linux
   
   # Add to PATH
   export PATH=$PATH:$ANDROID_HOME/tools
   export PATH=$PATH:$ANDROID_HOME/platform-tools
   ```

## Step 1: Generate Native Android Folder

Run Expo's prebuild to generate the `android/` folder:

```bash
npx expo prebuild
```

This will:
- Generate `android/` folder with all native Android code
- Generate `ios/` folder (if on macOS)
- Keep your Expo managed workflow benefits

**Note:** The `android/` folder is gitignored by default. If you want to track it, remove it from `.gitignore`.

### ⚠️ Important: No Development Builds Needed!

You **don't need** to set up development builds for local Gradle builds. Just run `prebuild` and you're ready to build APKs. See [LOCAL_BUILD_FAQ.md](./LOCAL_BUILD_FAQ.md) for more details.

## Step 2: Build APK with Gradle

### Option A: Using npm script (Recommended)

```bash
# Build release APK
npm run build:android:local

# Build debug APK
npm run build:android:local:debug

# Clean and build
npm run build:android:local:clean
```

### Option B: Using Gradle directly

```bash
cd android
./gradlew assembleRelease
```

The APK will be generated at:
```
android/app/build/outputs/apk/release/app-release.apk
```

### Option C: Using Android Studio

1. Open Android Studio
2. File → Open → Select the `android/` folder
3. Wait for Gradle sync to complete
4. Build → Build Bundle(s) / APK(s) → Build APK(s)
5. APK will be in `app/build/outputs/apk/release/`

## Step 3: Sign the APK (For Production)

### Generate a Keystore (First time only)

```bash
cd android/app
keytool -genkeypair -v -storetype PKCS12 -keystore my-release-key.keystore -alias my-key-alias -keyalg RSA -keysize 2048 -validity 10000
```

### Configure Signing

Create `android/keystore.properties`:

```properties
MYAPP_RELEASE_STORE_FILE=my-release-key.keystore
MYAPP_RELEASE_KEY_ALIAS=my-key-alias
MYAPP_RELEASE_STORE_PASSWORD=your-store-password
MYAPP_RELEASE_KEY_PASSWORD=your-key-password
```

Update `android/app/build.gradle`:

```gradle
def keystorePropertiesFile = rootProject.file("keystore.properties")
def keystoreProperties = new Properties()
if (keystorePropertiesFile.exists()) {
    keystoreProperties.load(new FileInputStream(keystorePropertiesFile))
}

android {
    ...
    signingConfigs {
        release {
            if (keystorePropertiesFile.exists()) {
                keyAlias keystoreProperties['MYAPP_RELEASE_KEY_ALIAS']
                keyPassword keystoreProperties['MYAPP_RELEASE_KEY_PASSWORD']
                storeFile file(keystoreProperties['MYAPP_RELEASE_STORE_FILE'])
                storePassword keystoreProperties['MYAPP_RELEASE_STORE_PASSWORD']
            }
        }
    }
    buildTypes {
        release {
            signingConfig signingConfigs.release
            minifyEnabled true
            shrinkResources true
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }
}
```

## Build Variants

### Debug APK
```bash
cd android && ./gradlew assembleDebug
```
Location: `android/app/build/outputs/apk/debug/app-debug.apk`

### Release APK (Unsigned)
```bash
cd android && ./gradlew assembleRelease
```
Location: `android/app/build/outputs/apk/release/app-release-unsigned.apk`

### Release APK (Signed)
After configuring signing:
```bash
cd android && ./gradlew assembleRelease
```
Location: `android/app/build/outputs/apk/release/app-release.apk`

## Optimizing APK Size

### Enable ProGuard/R8

The `android/app/build.gradle` should already have:

```gradle
buildTypes {
    release {
        minifyEnabled true
        shrinkResources true
        proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
    }
}
```

### Create ProGuard Rules

Create `android/app/proguard-rules.pro`:

```proguard
# Keep React Native classes
-keep class com.facebook.react.** { *; }
-keep class com.facebook.hermes.** { *; }
-keep class com.facebook.jni.** { *; }

# Keep Expo classes
-keep class expo.modules.** { *; }

# Keep your app classes
-keep class com.trustnet.agent.** { *; }
```

## Troubleshooting

### Issue: "SDK location not found"
```bash
# Set ANDROID_HOME
export ANDROID_HOME=$HOME/Library/Android/sdk
```

### Issue: "Gradle sync failed"
```bash
cd android
./gradlew clean
```

### Issue: "Build failed: OutOfMemoryError"
Add to `android/gradle.properties`:
```properties
org.gradle.jvmargs=-Xmx4096m -XX:MaxPermSize=512m -XX:+HeapDumpOnOutOfMemoryError -Dfile.encoding=UTF-8
```

### Issue: "Command not found: ./gradlew"
Make gradlew executable:
```bash
chmod +x android/gradlew
```

## Updating Native Code

If you change `app.json` or add new Expo modules:

```bash
# Regenerate native folders
npx expo prebuild --clean
```

## Workflow Comparison

| Method | Pros | Cons |
|--------|------|------|
| **EAS Build** | No local setup, cloud builds | Requires internet, build time limits |
| **Local Gradle** | Full control, faster iterations, offline | Requires Android SDK setup |

## Best Practice

- Use **local builds** for development and testing
- Use **EAS Build** for production releases and CI/CD
- Keep `android/` folder gitignored (regenerate with prebuild)
- Or commit `android/` if you need custom native code

## Quick Reference

```bash
# Generate native folders
npx expo prebuild

# Build release APK
npm run build:android:local

# Build debug APK
npm run build:android:local:debug

# Clean and rebuild
npm run build:android:local:clean

# Find your APK
ls -lh android/app/build/outputs/apk/release/
```

