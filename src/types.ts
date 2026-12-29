import type { NavigationData, navigationQueries } from './admin/navigation-data.ts';
import type { AdminRole } from './admin/permissions.ts';
import type { AdminLocale } from './admin/locale.ts';

export type AdminActor = {
  username: string;
  role: AdminRole;
  sessionHash: string;
  setupCompleted: number;
};

export type UserActor = {
  id: string;
  email: string;
  name: string;
  sessionHash: string;
};

export type AppEnv = {
  Bindings: {
    DB: D1Database;
    STORAGE: R2Bucket;
    SESSION_HASH_SALT: string;
    ADMIN_SETUP_TOKEN?: string;
    DATA_ENCRYPTION_KEY: string;
    ALTCHA_SECRET?: string;
    EMAIL_DELIVERY_MODE?: 'disabled' | 'preview' | 'webhook';
    EMAIL_WEBHOOK_URL?: string;
    EMAIL_WEBHOOK_TOKEN?: string;
    PAYMENT_WEBHOOK_SECRET?: string;
    TOSS_PAYMENTS_TEST_SECRET_KEY?: string;
    TOSS_PAYMENTS_LIVE_SECRET_KEY?: string;
  };
  Variables: {
    adminSessionHash: string;
    adminLocale: AdminLocale;
    adminActor: AdminActor;
    adminNavigation: Promise<NavigationData> | undefined;
    navigationPlan: ReturnType<typeof navigationQueries> | undefined;
    adminSettings: Readonly<Record<string,string>>;
    userActor: UserActor;
    userSession: Promise<UserActor | null> | undefined;
    enabledModuleIds: ReadonlySet<string>;
  };
};

export type InquiryStatus = 'received' | 'reviewing' | 'replied' | 'closed';

export type InquiryRow = {
  id: string;
  public_code: string;
  password_salt: string;
  password_hash: string;
  contact_cipher: string;
  category: string;
  subject: string;
  body: string;
  publish_consent: number;
  status: InquiryStatus;
  internal_note: string;
  created_at: number;
  updated_at: number;
};

export type InquiryListRow = Pick<InquiryRow, 'id' | 'public_code' | 'category' | 'subject' | 'status' | 'created_at'>;

export type ActivityRow = {
  id: number;
  slug: string;
  category: 'lecture' | 'publication' | 'column' | 'award';
  title: string;
  event_date: string | null;
  summary: string;
  image_key: string | null;
  body?: string | null;
  external_url: string | null;
  published: number;
  sort_order: number;
};

export type MediaAssetRow = {
  id: string;
  storage_key: string;
  original_name: string;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  sha256: string | null;
  status: 'active' | 'deleted';
  uploaded_by: string;
  created_at: number;
  deleted_at: number | null;
  usage_count?: number;
};

export type AuditLogRow = {
  id: string;
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string;
  details_json: string;
  created_at: number;
};
