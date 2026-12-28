export const CMS_API_VERSION = 'v1' as const;

export type CmsApiVersion = typeof CMS_API_VERSION;

export type CmsResponse<T> = {
  data: T;
  meta: {
    apiVersion: CmsApiVersion;
  };
};

export type CmsPaginatedResponse<T> = CmsResponse<T[]> & {
  meta: CmsResponse<unknown>['meta'] & {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
    facets: Record<string,string[]>;
  };
};

export type CmsSite = {
  id: string;
  name: string;
  settings: Record<string, string>;
};

export type CmsBoard = {
  slug: string;
  name: string;
  type: string;
  description: string;
  accessMode: 'public' | 'members' | 'paid';
  categoriesEnabled: boolean;
  commentsEnabled: boolean;
  searchEnabled: boolean;
  postsPerPage: number;
  seoTitle: string;
  seoDescription: string;
};

export type CmsBoardAccessOffer = {
  board: Pick<CmsBoard, 'slug' | 'name' | 'description' | 'accessMode'>;
  product: Pick<CmsProduct, 'id' | 'slug' | 'name' | 'description' | 'price'>;
  durationDays: number | null;
};

export type CmsPostSummary = {
  attachmentCount?: number;
  fields: Record<string,string>;
  id: number;
  slug: string;
  board: string;
  type: string;
  category: string;
  title: string;
  excerpt: string;
  imageKey: string;
  imageAlt: string;
  publishedAt: number;
  updatedAt: number;
};

export type CmsPost = CmsPostSummary & {
  attachments?: Array<{name:string;url:string;mimeType:string;size:number}>;
  bodyHtml: string;
  seoTitle: string;
  seoDescription: string;
};

export type CmsProduct = {
  id: string;
  sku: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  productType: string;
  requiresShipping: boolean;
  availableQuantity: number;
  imageKey: string;
  seoTitle: string;
};

export type CmsProductVariant = {
  id: string;
  sku: string;
  options: Record<string, string>;
  priceAdjustment: number;
  availableQuantity: number;
};

export type CmsProductDetail = CmsProduct & {
  variants: CmsProductVariant[];
};

export type CmsCourse = {
  id:string;slug:string;title:string;description:string;image_key:string|null;
  access_type:string;subject:string;level:string;instructor:string;duration_days:number|null;price_label:string;lesson_count?:number;
};
export type CmsLessonSummary = {id:string;title:string;sort_order:number;is_required:number;is_preview:number;duration_seconds:number};
export type CmsCourseDetail = CmsCourse & {descriptionHtml?:string;lessons:CmsLessonSummary[]};
export type CmsLearningAssessment = {
  id:string;title:string;passPercent:number;maxAttempts:number|null;attemptsUsed:number;canSubmit:boolean;
  latestAttempt:{id:string;score:number;passed:boolean;createdAt:number;review:Array<{questionId:string;prompt:string;promptHtml?:string;type:'single'|'multiple';selectedOptionIds:string[];correctOptionIds:string[];explanation:string;explanationHtml?:string;correct:boolean;options:Array<{id:string;text:string;isCorrect:boolean}>}>}|null;
  questions:Array<{id:string;prompt:string;promptHtml?:string;type:'single'|'multiple';options:Array<{id:string;text:string}>}>;
};
export type CmsLearningLesson = {
  id:string;courseId:string;title:string;courseSlug:string;courseTitle:string;bodyHtml:string;videoUrl:string;
  durationSeconds:number;isPreview:boolean;canSaveProgress:boolean;progress:{last_position:number|null;completed_at:number|null}|null;assessment:CmsLearningAssessment|null;
};
export type CmsEnrollment = {id:string;slug:string;title:string;subject:string;level:string;image_key:string|null;status:string;state:string;starts_at:number|null;expires_at:number|null;required_count:number;completed_count:number};
export type CmsFormSummary = {slug:string;title:string;description:string;kind:string;event_at:number|null;location:string;state:string};
export type CmsFormField = {key:string;label:string;type:string;required:boolean;options:string[]};
export type CmsForm = {slug:string;title:string;description:string;kind:string;replyEnabled:boolean;fields:CmsFormField[];consentText:string;version:number;eventAt:number|null;location:string;state:string;remaining:number|null};
