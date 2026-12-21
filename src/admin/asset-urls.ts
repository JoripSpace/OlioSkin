import { sha1 } from '@noble/hashes/legacy.js';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils.js';
import { ADMIN_STYLES } from './assets.ts';
import { ADMIN_CLIENT_JS } from './client.ts';
import { adminClientTranslations } from './client-messages.ts';

// 관리자 CSS·JS 주소의 버전은 실제 내용의 SHA-1 앞 10자리다. 내용이 바뀌면 주소가 바뀌므로
// immutable 캐시가 옛 파일을 붙잡지 않고, 같은 내용이면 배포가 바뀌어도 주소가 유지된다.
const contentVersion = (text: string) => bytesToHex(sha1(utf8ToBytes(text))).slice(0, 10);

export const ADMIN_CSS_HREF = `/assets/admin.css?v=${contentVersion(ADMIN_STYLES)}`;
export const ADMIN_JS_HREF = `/assets/admin.js?v=${contentVersion(ADMIN_CLIENT_JS + JSON.stringify(adminClientTranslations))}`;
