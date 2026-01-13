import { APP_VERSION } from '@/constants/version';

/**
 * Get the current app version
 * Returns the manually maintained version constant
 */
export function getAppVersion(): string {
  return APP_VERSION;
}

/**
 * Normalize version strings for comparison
 * Converts "1.0.0" to "1.0.0.0" format
 */
function normalizeVersion(version: string): string {
  const parts = version.split('.');
  // Ensure we have 4 parts (major.minor.patch.build)
  while (parts.length < 4) {
    parts.push('0');
  }
  return parts.slice(0, 4).join('.');
}

/**
 * Compare two version strings
 * Returns true if versions are equal (normalized)
 */
export function areVersionsEqual(version1: string, version2: string): boolean {
  return normalizeVersion(version1) === normalizeVersion(version2);
}

