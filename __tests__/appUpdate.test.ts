import {
  extractHighlights,
  formatApkSize,
  formatEta,
  isNewerVersion,
  normalizeTagName,
  parseReleaseResponse,
  parseVersionParts,
  resolveUpdateVersion,
} from '../src/utils/appUpdate';

describe('App Update version helpers', () => {
  it('normalizes v-prefixed tags', () => {
    expect(normalizeTagName('v1.2.3')).toBe('1.2.3');
    expect(normalizeTagName('  V2.0  ')).toBe('2.0');
  });

  it('parses numeric version parts', () => {
    expect(parseVersionParts('1.0.0.0')).toEqual([1, 0, 0, 0]);
    expect(parseVersionParts('v2.4.1')).toEqual([2, 4, 1]);
    expect(parseVersionParts('release')).toEqual([]);
  });

  it('detects newer releases', () => {
    expect(isNewerVersion('v1.0.1', '1.0.0.0')).toBe(true);
    expect(isNewerVersion('1.0.3', '1.0.2')).toBe(true);
    expect(isNewerVersion('v1.0.2', '1.0.2')).toBe(false);
    expect(isNewerVersion('0.9.9', '1.0.2')).toBe(false);
  });
});

describe('APK version resolution', () => {
  it('prefers the version embedded in the APK over the GitHub tag', () => {
    expect(resolveUpdateVersion('1.0.2', '1.0.1')).toBe('1.0.1');
    // Already installed 1.0.1 -> no further prompt for the same APK.
    expect(isNewerVersion(resolveUpdateVersion('1.0.2', '1.0.1'), '1.0.1')).toBe(false);
  });

  it('falls back to the tag when the APK version is missing', () => {
    expect(resolveUpdateVersion('v1.0.3', null)).toBe('1.0.3');
  });
});

describe('GitHub release parsing', () => {
  const asset = {
    name: 'What-s-ME-v1.0.3-release.apk',
    browser_download_url: 'https://example.com/download/app.apk',
    size: 12345,
    content_type: 'application/vnd.android.package-archive',
  };

  it('extracts version, notes and APK asset', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.3',
      body: 'Bug fixes',
      published_at: '2026-11-26T00:00:00Z',
      assets: [asset],
    });

    expect(release?.version).toBe('1.0.3');
    expect(release?.notes).toBe('Bug fixes');
    expect(release?.apk?.name).toBe(asset.name);
    expect(release?.apk?.url).toBe(asset.browser_download_url);
  });

  it('never selects a debug APK', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.3',
      assets: [
        { ...asset, name: 'What-s-ME-v1.0.3-debug.apk' },
        asset,
      ],
    });
    expect(release?.apk?.name).toBe(asset.name);
  });

  it('reports no direct APK when a release only has debug APKs', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.3',
      assets: [{ ...asset, name: 'What-s-ME-v1.0.3-debug.apk' }],
    });
    expect(release?.apk).toBeNull();
  });

  it('ignores stale APK assets from older releases', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.9',
      assets: [
        { ...asset, name: 'What-s-ME-v1.0.7-arm64-v8a-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.7-universal-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.9-release.apk' },
      ],
    });
    expect(release?.apk?.name).toBe('What-s-ME-v1.0.9-release.apk');
  });

  it('prefers the universal APK when several match the version', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.9',
      assets: [
        { ...asset, name: 'What-s-ME-v1.0.9-arm64-v8a-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.9-universal-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.9-armeabi-v7a-release.apk' },
      ],
    });
    expect(release?.apk?.name).toBe('What-s-ME-v1.0.9-universal-release.apk');
  });

  it('does not match a version that is only a prefix of another', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.9',
      assets: [
        { ...asset, name: 'What-s-ME-v1.0.90-arm64-v8a-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.9-arm64-v8a-release.apk' },
      ],
    });
    expect(release?.apk?.name).toBe('What-s-ME-v1.0.9-arm64-v8a-release.apk');
  });

  it('falls back to the first APK when no asset matches the release version', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.9',
      assets: [
        { ...asset, name: 'What-s-ME-v1.0.8-arm64-v8a-release.apk' },
        { ...asset, name: 'What-s-ME-v1.0.8-universal-release.apk' },
      ],
    });
    expect(release?.apk?.name).toBe('What-s-ME-v1.0.8-universal-release.apk');
  });

  it('reports no direct APK when a release has no APK asset', () => {
    const release = parseReleaseResponse({
      tag_name: 'v1.0.4',
      body: 'Source only release',
      assets: [{ name: 'source.zip', browser_download_url: 'https://x/source.zip' }],
    });
    expect(release?.apk).toBeNull();
  });

  it('ignores malformed responses', () => {
    expect(parseReleaseResponse(null)).toBeNull();
    expect(parseReleaseResponse({})).toBeNull();
    expect(parseReleaseResponse({ tag_name: '' })).toBeNull();
  });
});

describe('Update screen helpers', () => {
  it('turns markdown release notes into clean highlight lines', () => {
    const notes = [
      '## What’s new',
      '- HD video saves in original quality',
      '* Faster status loading',
      '',
      '[Full changelog](https://example.com)',
    ].join('\n');

    expect(extractHighlights(notes)).toEqual([
      'HD video saves in original quality',
      'Faster status loading',
    ]);
  });

  it('hides the CI build boilerplate behind a friendly default', () => {
    const notes =
      'Fresh standalone release APK built from 0123456789abcdef. Bundled JS, minified. Open the app to install this update directly - no GitHub visit needed.';
    expect(extractHighlights(notes)).toEqual([
      'Bug fixes and performance improvements.',
    ]);
  });

  it('limits highlights to the requested count', () => {
    expect(extractHighlights('a\nb\nc\nd\ne', 2)).toEqual(['a', 'b']);
  });

  it('formats the APK size for the version pill', () => {
    expect(formatApkSize(0)).toBe('');
    expect(formatApkSize(48_878_523)).toBe('46.6 MB');
    expect(formatApkSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });

  it('formats the remaining download time', () => {
    expect(formatEta(0)).toBe('');
    expect(formatEta(3.6)).toBe('~4s left');
    expect(formatEta(95)).toBe('~2m left');
  });
});
