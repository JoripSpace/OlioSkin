export type AssetVersions = Record<string, { version: string; type: string }>;

const revalidate = 'max-age=0, must-revalidate';

function assetFor(url: URL, assets: AssetVersions) {
  const variant = url.pathname === '/assets/admin.js' && url.searchParams.get('lang') === 'en' ? '?lang=en' : '';
  const key = url.pathname + variant;
  return Object.hasOwn(assets, key) ? assets[key] : undefined;
}

function versionUrl(value: string, page: URL, assets: AssetVersions) {
  if (!value || value.startsWith('#')) return value;
  try {
    const url = new URL(value.replace(/&(?:amp|#38);/gi, '&'), page);
    if (url.origin !== page.origin) return value;
    const asset = assetFor(url, assets);
    if (!asset) return value;
    url.searchParams.set('v', asset.version);
    return `${url.pathname}${url.search.replaceAll('&', '&amp;')}${url.hash}`;
  } catch {
    return value;
  }
}

function versionHtml(source: string, page: URL, assets: AssetVersions) {
  // Skip comments and raw text while still processing the opening tag of a script.
  return source.replace(/<!--[\s\S]*?-->|<(script|style|textarea|title)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>[\s\S]*?<\/\1\s*>|<[a-z][\w:-]*(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi, tag => {
    if (tag.startsWith('<!--')) return tag;
    const opening = tag.match(/^<(?:[^"'<>]|"[^"]*"|'[^']*')*>/)?.[0] ?? tag;
    const updated = opening.replace(/(\s+)([^\s"'<>/=]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s"'=<>`]+))?/g,
      (attribute, space: string, name: string, raw?: string) => {
        if (!raw || !/^(src|href|poster|srcset)$/i.test(name)) return attribute;
        const value = /^['"]/.test(raw) ? raw.slice(1, -1) : raw;
        const url = /^srcset$/i.test(name)
          ? value.replace(/(\s*)(data:[^\s]+|[^\s,]+)([^,]*)(,|$)/gi,
            (_candidate, space: string, address: string, descriptor: string, comma: string) =>
              space + versionUrl(address, page, assets) + descriptor + comma)
          : versionUrl(value, page, assets);
        return url === value ? attribute : `${space}${name}="${url.replaceAll('"', '&quot;')}"`;
      });
    return updated + tag.slice(opening.length);
  });
}

function matchesEtag(header: string, etag: string) {
  return header.trim() === '*' ||
    [...header.matchAll(/(?:^|,)\s*(?:W\/)?("[^"\r\n]*")\s*(?=,|$)/g)].some(match => match[1] === etag);
}

export async function staticCache(request: Request, fetch: (request: Request) => Promise<Response>, assets: AssetVersions) {
  const page = new URL(request.url);
  const read = request.method === 'GET' || request.method === 'HEAD';
  const asset = read ? assetFor(page, assets) : undefined;
  const conditional = request.headers.get('If-None-Match');
  if (asset && conditional !== null) {
    const headers = new Headers(request.headers);
    headers.delete('If-None-Match');
    request = new Request(request, { headers });
  }
  const response = await fetch(request);
  const headers = new Headers(response.headers);
  const contentType = headers.get('Content-Type')?.toLowerCase() ?? '';
  if (asset && response.status === 200 && !contentType.startsWith('text/html')) {
    const requested = page.searchParams.getAll('v');
    const etag = `"${asset.version}"`;
    const fallback = asset.type.startsWith('image/') ? 'public, max-age=86400' : revalidate;
    headers.set('Cache-Control', requested.length === 0 ? fallback :
      requested.length === 1 && requested[0] === asset.version ? 'public, max-age=31536000, immutable' : 'no-store');
    headers.set('ETag', etag);
    if (conditional && matchesEtag(conditional, etag)) {
      headers.delete('Content-Length');
      await response.body?.cancel();
      return new Response(null, { status: 304, headers });
    }
    return new Response(response.body, { status: response.status, headers });
  }
  if (!contentType.startsWith('text/html')) return response;
  const previous = headers.get('Cache-Control') ?? '';
  const sensitive = /\bprivate\b/i.test(previous) || headers.has('Set-Cookie') || request.headers.has('Authorization');
  const privacy = sensitive || !read || response.status !== 200
    ? previous.split(',').map(value => value.trim()).filter(value => /^(private|no-store)$/i.test(value)) : [];
  headers.set('Cache-Control', [...privacy, revalidate].join(', '));
  headers.delete('Content-Length');
  headers.delete('ETag');
  const body = response.body ? versionHtml(await response.text(), page, assets) : null;
  return new Response(body, { status: response.status, statusText: response.statusText, headers });
}
