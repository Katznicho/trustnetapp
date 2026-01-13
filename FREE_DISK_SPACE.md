# Freeing Up Disk Space

## Current Situation
Your disk is **98% full** with only **5.4GB free**. Android builds need at least **10-15GB free** to complete successfully.

## Quick Fixes (Do These Now)

### 1. Clean Gradle Caches (Already Done)
```bash
# Global Gradle cache
rm -rf ~/.gradle/caches

# Project Gradle cache
rm -rf android/.gradle
```

### 2. Clean Build Folders
```bash
# Android build artifacts
rm -rf android/app/build
rm -rf android/build

# iOS build artifacts (if exists)
rm -rf ios/build
```

### 3. Clean Node Modules (If Safe)
```bash
# Remove and reinstall (saves space from duplicate packages)
rm -rf node_modules
npm install
```

### 4. Clean Expo Cache
```bash
rm -rf .expo
rm -rf node_modules/.cache
```

## More Aggressive Cleanup

### Clean System Caches
```bash
# macOS system caches
sudo rm -rf ~/Library/Caches/*

# Xcode derived data (if you have Xcode)
rm -rf ~/Library/Developer/Xcode/DerivedData
```

### Clean Docker (if installed)
```bash
docker system prune -a --volumes
```

### Clean Homebrew (if installed)
```bash
brew cleanup --prune=all
```

## Check What's Using Space

```bash
# Find large directories
du -sh ~/* | sort -hr | head -20

# Find large files
find ~ -type f -size +100M -exec ls -lh {} \; | awk '{print $5, $9}' | sort -hr | head -20
```

## Recommended: Use EAS Build Instead

Since you're low on disk space, consider using **EAS Build** (cloud builds) instead:

```bash
# Build in the cloud (no local disk space needed)
eas build --platform android --profile production
```

**Benefits:**
- ✅ No local disk space required
- ✅ Faster (no local compilation)
- ✅ Consistent build environment
- ✅ Works on any machine

## After Freeing Space

Once you have **15GB+ free**, try building again:

```bash
# Clean everything first
cd android && ./gradlew clean
rm -rf android/app/build

# Then build
npm run build:android:local
```

## Monitor Disk Space

```bash
# Check current space
df -h .

# Watch space during build
watch -n 5 'df -h .'
```

## Minimum Requirements

- **For local builds:** 15-20GB free space
- **For EAS builds:** 1-2GB free space (just for source code)

## Recommendation

Given your current disk space situation, I **strongly recommend using EAS Build** instead of local builds:

```bash
eas build --platform android --profile production
```

This will:
- ✅ Build in the cloud (no local space needed)
- ✅ Be faster
- ✅ Avoid disk space issues
- ✅ Still give you the APK you need






















