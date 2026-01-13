#!/bin/bash

# App Size Optimization Script
# This script removes unused dependencies to reduce app size

echo "🔍 Analyzing dependencies..."

# Remove unused React Navigation packages (Expo Router handles navigation)
echo "📦 Removing unused @react-navigation packages..."
npm uninstall @react-navigation/bottom-tabs @react-navigation/elements

# Remove unused Expo packages
echo "📦 Removing unused Expo packages..."
npm uninstall expo-web-browser expo-system-ui expo-haptics

# Remove web support if not needed (saves ~5-10MB)
read -p "❓ Do you need web support? (y/n) " -n 1 -r
echo
if [[ ! $REPLY =~ ^[Yy]$ ]]; then
    echo "📦 Removing web support packages..."
    npm uninstall react-native-web react-dom
    echo "✅ Removed web support (saved ~5-10MB)"
else
    echo "✅ Keeping web support"
fi

echo ""
echo "✅ Optimization complete!"
echo ""
echo "📊 Next steps:"
echo "1. Run: npm install"
echo "2. Test your app to ensure everything works"
echo "3. Rebuild: eas build --platform android --profile production"
echo "4. Compare APK sizes before/after"
echo ""
echo "💡 Additional optimizations:"
echo "- Compress images in assets/images/"
echo "- Remove console.log statements"
echo "- Enable ProGuard/R8 (already configured in eas.json)"























