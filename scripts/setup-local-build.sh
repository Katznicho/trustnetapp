#!/bin/bash

# Setup script for local Android builds

echo "🚀 Setting up local Android build environment..."

# Check if Android SDK is installed
if [ -z "$ANDROID_HOME" ]; then
    echo "⚠️  ANDROID_HOME is not set"
    echo "Please set it in your ~/.zshrc or ~/.bashrc:"
    echo "  export ANDROID_HOME=\$HOME/Library/Android/sdk  # macOS"
    echo "  export ANDROID_HOME=\$HOME/Android/Sdk  # Linux"
    echo "  export PATH=\$PATH:\$ANDROID_HOME/tools"
    echo "  export PATH=\$PATH:\$ANDROID_HOME/platform-tools"
    exit 1
fi

echo "✅ ANDROID_HOME is set to: $ANDROID_HOME"

# Check Java
if ! command -v java &> /dev/null; then
    echo "❌ Java is not installed"
    echo "Please install JDK 17 or higher"
    exit 1
fi

JAVA_VERSION=$(java -version 2>&1 | head -n 1)
echo "✅ Java found: $JAVA_VERSION"

# Generate native folders if they don't exist
if [ ! -d "android" ]; then
    echo "📦 Generating native Android folder..."
    npx expo prebuild --platform android
    echo "✅ Android folder generated"
else
    echo "✅ Android folder already exists"
fi

# Make gradlew executable
if [ -f "android/gradlew" ]; then
    chmod +x android/gradlew
    echo "✅ Made gradlew executable"
fi

echo ""
echo "✅ Setup complete!"
echo ""
echo "📱 Next steps:"
echo "1. Build release APK: npm run build:android:local"
echo "2. Build debug APK: npm run build:android:local:debug"
echo "3. APK location: android/app/build/outputs/apk/release/app-release.apk"
echo ""
echo "💡 Tip: Open android/ folder in Android Studio for GUI building"























