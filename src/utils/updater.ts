export const APP_VERSION = "2.0.1";
export const GITHUB_REPO = "mosalah15/FluxGet";
export const GITHUB_RELEASES_PAGE = `https://github.com/${GITHUB_REPO}/releases`;

export interface UpdateCheckResult {
  ok: boolean;
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  releaseName?: string;
  releaseNotes?: string;
  publishedAt?: string;
  downloadUrl?: string;
  downloadFileName?: string;
  htmlUrl: string;
  error?: string;
}

export function normalizeVersion(raw: string): string {
  return (raw || "").trim().replace(/^v/i, "");
}

export function compareVersions(a: string, b: string): number {
  const pa = normalizeVersion(a)
    .split(".")
    .map((n) => parseInt(n.replace(/\D.*$/, ""), 10) || 0);
  const pb = normalizeVersion(b)
    .split(".")
    .map((n) => parseInt(n.replace(/\D.*$/, ""), 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const da = pa[i] ?? 0;
    const db = pb[i] ?? 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

export async function getRunningAppVersion(): Promise<string> {
  try {
    if (typeof window !== "undefined" && window.electronRealm?.getAppVersion) {
      const v = await window.electronRealm.getAppVersion();
      if (v && v.trim()) return normalizeVersion(v);
    }
  } catch {
    // ignore
  }
  return APP_VERSION;
}

interface GitHubAsset {
  name?: string;
  browser_download_url?: string;
}

export async function checkForFluxGetUpdate(
  explicitVersion?: string
): Promise<UpdateCheckResult> {
  const currentVersion = normalizeVersion(explicitVersion || (await getRunningAppVersion()));
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), 10000);

  try {
    const res = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
      headers: { Accept: "application/vnd.github+json" },
      signal: ctrl.signal,
    });

    if (res.status === 404) {
      // Fallback to tags if no formal GitHub release is published yet
      const tagsRes = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/tags?per_page=1`, {
        headers: { Accept: "application/vnd.github+json" },
        signal: ctrl.signal,
      });
      if (tagsRes.ok) {
        const tags = (await tagsRes.json()) as Array<{ name?: string }>;
        const latestTag = normalizeVersion(tags?.[0]?.name || currentVersion);
        return {
          ok: true,
          currentVersion,
          latestVersion: latestTag,
          hasUpdate: compareVersions(latestTag, currentVersion) > 0,
          htmlUrl: GITHUB_RELEASES_PAGE,
        };
      }
    }

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      tag_name?: string;
      name?: string;
      body?: string;
      published_at?: string;
      html_url?: string;
      assets?: GitHubAsset[];
    };

    const latestVersion = normalizeVersion(data.tag_name || data.name || currentVersion);
    const assets = Array.isArray(data.assets) ? data.assets : [];

    // Prefer our custom FluxGet-Setup-*-win64.exe, then any .exe/.msi, then portable zip
    const preferredAsset =
      assets.find((a) => /fluxget-setup.*\.exe$/i.test(a.name || "")) ||
      assets.find((a) => /\.exe$/i.test(a.name || "")) ||
      assets.find((a) => /\.msi$/i.test(a.name || "")) ||
      assets.find((a) => /portable.*\.zip$/i.test(a.name || ""));

    return {
      ok: true,
      currentVersion,
      latestVersion,
      hasUpdate: compareVersions(latestVersion, currentVersion) > 0,
      releaseName: data.name || `FluxGet v${latestVersion}`,
      releaseNotes: data.body || "",
      publishedAt: data.published_at,
      downloadUrl: preferredAsset?.browser_download_url,
      downloadFileName: preferredAsset?.name,
      htmlUrl: data.html_url || GITHUB_RELEASES_PAGE,
    };
  } catch (err) {
    return {
      ok: false,
      currentVersion,
      latestVersion: currentVersion,
      hasUpdate: false,
      htmlUrl: GITHUB_RELEASES_PAGE,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    window.clearTimeout(timer);
  }
}
