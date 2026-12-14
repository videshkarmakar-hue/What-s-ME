/**
 * Pure helpers for the in-app App Update feature.
 * No React Native imports here so these can be unit-tested in isolation.
 */

export interface AppReleaseAsset {
  name: string;
  url: string;
  size: number;
  contentType: string;
}

export interface AppRelease {
  tag: string;
  version: string;
  notes: string;
  publishedAt: string;
  apk: AppReleaseAsset | null;
}

interface GitHubAssetJson {
  name?: unknown;
  browser_download_url?: unknown;
  size?: unknown;
  content_type?: unknown;
}

interface GitHubReleaseJson {
  tag_name?: unknown;
  body?: unknown;
  published_at?: unknown;
  assets?: unknown;
}

const isString = (value: unknown): value is string => typeof value === 'string';

export function normalizeTagName(tag: string): string {
  return tag.trim().replace(/^v/i, '');
}

export function parseVersionParts(value: string): number[] {
  const matches = value.match(/\d+/g);
  return matches ? matches.map(Number) : [];
}

/** True when `remote` is a higher version than `current`. */
export function isNewerVersion(remote: string, current: string): boolean {
  const remoteParts = parseVersionParts(normalizeTagName(remote));
  const currentParts = parseVersionParts(normalizeTagName(current));
  const length = Math.max(remoteParts.length, currentParts.length);

  for (let index = 0; index < length; index++) {
    const remotePart = remoteParts[index] ?? 0;
    const currentPart = currentParts[index] ?? 0;
    if (remotePart !== currentPart) {
      return remotePart > currentPart;
    }
  }
  return false;
}

/**
 * The GitHub tag can drift from the version embedded in the uploaded APK.
 * Prefer the APK's real version so the app never prompts repeatedly for an
 * update that is already installed.
 */
export function resolveUpdateVersion(
  tagVersion: string,
  apkVersion: string | null,
): string {
  if (
    apkVersion &&
    apkVersion.trim() !== '' &&
    parseVersionParts(apkVersion).length > 0
  ) {
    return normalizeTagName(apkVersion);
  }
  return normalizeTagName(tagVersion);
}

const DEFAULT_HIGHLIGHT = 'Bug fixes and performance improvements.';

/**
 * Turns a GitHub release body into short, readable "What's new" lines for the
 * update screen. Markdown bullets, headings, links and the auto-generated
 * changelog footer are stripped so the screen stays clean.
 */
export function extractHighlights(notes: string, limit: number = 4): string[] {
  const lines = notes
    .split(/\r?\n/)
    .map(line =>
      line
        // Keep link text, drop the URL: "[Details](https://…)" -> "Details".
        .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/^[\s#>*\u2022\-–—]+/, '')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(line => line.length > 0)
    .filter(line => !/^full changelog/i.test(line))
    .filter(line => !/^https?:\/\//i.test(line))
    .filter(line => !/^what['\u2019]?s (changed|new)$/i.test(line))
    // Drop the auto-generated release body from the CI workflow: it describes
    // the build, not user-facing changes.
    .filter(line => !/standalone release apk/i.test(line))
    .filter(line => !/built from [0-9a-f]{7,}/i.test(line))
    .filter(line => !/no github visit needed/i.test(line));

  if (lines.length === 0) return [DEFAULT_HIGHLIGHT];
  return lines.slice(0, Math.max(1, limit));
}

/** Human-readable APK size for the version pill, e.g. "48.9 MB". */
export function formatApkSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '';
  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(megabytes >= 100 ? 0 : 1)} MB`;
}

/** Short time-left label for the download progress row, e.g. "~4s left". */
export function formatEta(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `~${Math.max(1, Math.round(seconds))}s left`;
  return `~${Math.ceil(seconds / 60)}m left`;
}

const escapeRegExp = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the asset file name contains this exact version (1.0.9, not 1.0.90). */
function assetMatchesVersion(name: string, version: string): boolean {
  const normalized = normalizeTagName(version);
  if (!normalized) return false;
  const pattern = new RegExp(
    `(^|[^0-9])v?${escapeRegExp(normalized)}([^0-9]|$)`,
    'i',
  );
  return pattern.test(name);
}

/**
 * Picks the most installable APK from a release.
 *
 * Debug APKs are excluded: they do not bundle JS and only show the red
 * "Unable to load script" screen when installed standalone, which is the exact
 * failure this updater exists to avoid. A release with only debug assets is
 * treated as having no direct download.
 *
 * A version match beats everything: older releases accumulated stale APK
 * assets, and downloading one of those would either install an older build or
 * be rejected as a downgrade. Within the matching assets a universal APK is
 * preferred (works on every device), then arm64, then the remaining ABIs.
 */
function pickBestApk(
  assets: AppReleaseAsset[],
  version: string,
): AppReleaseAsset | null {
  const installable = assets.filter(asset => !/debug/i.test(asset.name));
  if (installable.length === 0) return null;

  const score = (asset: AppReleaseAsset): number => {
    const name = asset.name.toLowerCase();
    let value = 0;

    if (assetMatchesVersion(asset.name, version)) value += 100;

    if (name.includes('universal')) value += 40;
    else if (name.includes('arm64-v8a')) value += 30;
    else if (name.includes('armeabi-v7a')) value += 20;
    else if (name.includes('x86_64')) value += 10;
    else if (name.includes('x86')) value += 5;

    return value;
  };

  return installable.reduce((best, candidate) =>
    score(candidate) > score(best) ? candidate : best,
  );
}

/**
 * Converts a GitHub "latest release" response into the shape used by the app.
 * Returns null when the response is not a usable release.
 */
export function parseReleaseResponse(json: unknown): AppRelease | null {
  if (!json || typeof json !== 'object') return null;

  const release = json as GitHubReleaseJson;
  if (!isString(release.tag_name) || release.tag_name.trim() === '') {
    return null;
  }

  const rawAssets = Array.isArray(release.assets) ? release.assets : [];
  const apkAssets: AppReleaseAsset[] = [];

  for (const raw of rawAssets) {
    if (!raw || typeof raw !== 'object') continue;
    const asset = raw as GitHubAssetJson;
    if (
      !isString(asset.name) ||
      !asset.name.toLowerCase().endsWith('.apk') ||
      !isString(asset.browser_download_url) ||
      asset.browser_download_url.trim() === ''
    ) {
      continue;
    }
    apkAssets.push({
      name: asset.name,
      url: asset.browser_download_url,
      size: typeof asset.size === 'number' ? asset.size : 0,
      contentType: isString(asset.content_type)
        ? asset.content_type
        : 'application/vnd.android.package-archive',
    });
  }

  const version = normalizeTagName(release.tag_name);

  return {
    tag: release.tag_name,
    version,
    notes: isString(release.body) ? release.body : '',
    publishedAt: isString(release.published_at) ? release.published_at : '',
    apk: pickBestApk(apkAssets, version),
  };
}
