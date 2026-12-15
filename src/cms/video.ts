export type VideoProvider = 'vimeo' | 'youtube' | 'cloudflare-stream';

const DEFAULT_VIDEO_PROVIDERS: readonly VideoProvider[] = ['youtube', 'vimeo'];

export type CloudflareStreamReference = {
  hostname: string;
  videoId: string;
};

export type CloudflareStreamSigningKey = {
  keyId: string;
  jwk: string;
};

export function cloudflareStreamReference(value: string): CloudflareStreamReference | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
    const hostname = url.hostname.toLowerCase();
    if (!/^customer-[a-z0-9-]{1,50}\.cloudflarestream\.com$/.test(hostname)) return null;
    const match = url.pathname.match(/^\/([a-f0-9]{32})(?:\/iframe)?\/?$/i);
    if (!match) return null;
    return { hostname, videoId: match[1].toLowerCase() };
  } catch {
    return null;
  }
}

export function videoProviderFor(value: string): VideoProvider | null {
  if (cloudflareStreamReference(value)) return 'cloudflare-stream';
  if (videoEmbed(value, ['vimeo'])) return 'vimeo';
  if (videoEmbed(value, ['youtube'])) return 'youtube';
  return null;
}

export function videoEmbed(value: string, providers: readonly VideoProvider[] = DEFAULT_VIDEO_PROVIDERS): string {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    const host = url.hostname.toLowerCase();
    if (providers.includes('cloudflare-stream')) {
      const stream = cloudflareStreamReference(value);
      if (stream) return `https://${stream.hostname}/${stream.videoId}/iframe`;
    }
    if (providers.includes('youtube') && ['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be'].includes(host)) {
      const id = host === 'youtu.be' ? url.pathname.split('/')[1] : url.searchParams.get('v') || url.pathname.match(/^\/(?:embed|shorts)\/([\w-]+)/)?.[1];
      return id && /^[\w-]{11}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : '';
    }
    if (providers.includes('vimeo') && ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
      const match = url.pathname.match(/^\/(?:video\/)?(\d+)(?:\/([a-zA-Z0-9]+))?\/?$/);
      if (!match) return '';
      const params = new URLSearchParams({ dnt: '1', title: '0', byline: '0', portrait: '0' });
      const hash = url.searchParams.get('h') || match[2];
      if (hash && /^[a-zA-Z0-9]+$/.test(hash)) params.set('h', hash);
      return `https://player.vimeo.com/video/${match[1]}?${params}`;
    }
  } catch { /* Invalid provider URLs are displayed without an embedded player. */ }
  return '';
}

function decodeJwk(value: string): JsonWebKey {
  const input = value.trim();
  const decoded = input.startsWith('{')
    ? input
    : atob(input.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - input.length % 4) % 4));
  const jwk = JSON.parse(decoded) as JsonWebKey;
  if (jwk.kty !== 'RSA' || typeof jwk.d !== 'string' || !jwk.d || typeof jwk.n !== 'string' || !jwk.n || typeof jwk.e !== 'string' || !jwk.e) {
    throw new Error('invalid_stream_signing_key');
  }
  return jwk;
}

function base64Url(bytes: Uint8Array) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function base64UrlJson(value: unknown) {
  return base64Url(new TextEncoder().encode(JSON.stringify(value)));
}

export async function validateCloudflareStreamSigningKey(keyId: string, jwk: string) {
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(keyId)) return false;
  try {
    await crypto.subtle.importKey(
      'jwk',
      decodeJwk(jwk),
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['sign'],
    );
    return true;
  } catch {
    return false;
  }
}

export async function cloudflareStreamSignedEmbed(
  value: string,
  signingKey: CloudflareStreamSigningKey,
  now = Date.now(),
  expiresAt:number|null=null,
) {
  const stream = cloudflareStreamReference(value);
  if (!stream) return '';
  const jwk = decodeJwk(signingKey.jwk);
  const key = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const keyId = signingKey.keyId;
  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(keyId)) throw new Error('invalid_stream_signing_key');
  const expiry=Math.min(Math.floor(now/1000)+3600,expiresAt===null?Infinity:Math.floor(expiresAt/1000));
  if(expiry<=Math.floor(now/1000))return '';
  const input = `${base64UrlJson({ alg: 'RS256', kid: keyId })}.${base64UrlJson({ sub: stream.videoId, kid: keyId, exp: expiry })}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(input));
  const token = `${input}.${base64Url(new Uint8Array(signature))}`;
  return `https://${stream.hostname}/${token}/iframe`;
}
