# App Size Optimization Guide

## ⚠️ You DON'T Need to Opt Out of Expo!

Expo can produce lightweight apps with proper optimization. Here's how to reduce your app size significantly.

## Current Issues Found

1. **Unused Navigation Packages** - `@react-navigation/bottom-tabs` and `@react-navigation/elements` not used (Expo Router handles navigation)
2. **Unused Expo Packages** - `expo-web-browser`, `expo-system-ui`, `expo-haptics` not used in code
3. **Web Support** - `react-native-web` and `react-dom` add ~5-10MB if not needed
4. **Build Optimizations** - Added production optimizations to `eas.json`

## ✅ Already Optimized

- ✅ Hermes enabled (default in Expo)
- ✅ New Architecture enabled (better performance)
- ✅ Using `expo-image` for optimized images
- ✅ Using Zustand (lightweight state management)
- ✅ Production build optimizations added to `eas.json`

## Optimization Steps

### 1. Remove Unused Dependencies (Saves ~3-5MB)

Remove these packages that aren't being used:

```bash
npm uninstall @react-navigation/bottom-tabs @react-navigation/elements @react-navigation/native
npm uninstall expo-web-browser expo-symbols expo-system-ui
npm uninstall react-native-web react-dom  # Only if you don't need web support
```

### 2. Enable Build Optimizations in `eas.json`

Add these optimizations to your build profiles:

```json
{
  "build": {
    "production": {
      "android": {
        "buildType": "apk",
        "gradleCommand": ":app:bundleRelease",
        "image": "latest"
      },
      "env": {
        "NODE_ENV": "production"
      }
    }
  }
}
```

### 3. Enable ProGuard/R8 (Saves ~20-30% size)

Create or update `android/app/proguard-rules.pro` (if you eject) or use EAS build config.

### 4. Optimize Images

- Use WebP format instead of PNG
- Compress all images in `assets/images/`
- Remove unused images
- Use `expo-image` with proper caching (you're already using it)

### 5. Code Splitting & Lazy Loading

- Use dynamic imports for heavy screens
- Lazy load components that aren't immediately visible

### 6. Remove Console Logs in Production

Add to your build script or use a babel plugin to strip console logs.

### 7. Enable Hermes (Already enabled by default in Expo)

Hermes is enabled by default and reduces bundle size significantly.

## Expected Results

- **Before**: ~40-60MB APK
- **After**: ~15-25MB APK (50-60% reduction)

## Quick Wins (Do These First)

1. Remove unused `@react-navigation/*` packages
2. Remove `expo-web-browser`, `expo-symbols`, `expo-system-ui` if unused
3. Remove `react-native-web` and `react-dom` if you don't need web
4. Compress all images
5. Remove console.log statements

## Performance vs Size Trade-offs

- **Keep Expo Router** - It's optimized and file-based routing is efficient
- **Keep Expo** - The managed workflow saves development time
- **Keep Hermes** - Already enabled, great for performance
- **Keep New Architecture** - Better performance, slightly larger but worth it

## Monitoring App Size

After each optimization, check your APK size:
```bash
# After building, check the APK size
ls -lh *.apk
```

## Next Steps

1. Run the dependency cleanup script
2. Update `eas.json` with optimizations
3. Rebuild and compare sizes
4. If still too large, consider:
   - Splitting into multiple smaller apps
   - Using app bundles (AAB) instead of APK
   - Further code splitting

