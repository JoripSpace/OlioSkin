import type {
  CmsBoard,
  CmsBoardAccessOffer,
  CmsPaginatedResponse,
  CmsPost,
  CmsPostSummary,
  CmsProduct,
  CmsProductDetail,
  CmsResponse,
  CmsSite,
  CmsCourse, CmsCourseDetail, CmsLearningLesson, CmsEnrollment, CmsFormSummary, CmsForm,
} from './contracts.ts';

export type CmsClientOptions = {
  baseUrl: string;
  fetch?: typeof globalThis.fetch;
  credentials?: RequestCredentials;
};

function baseUrl(value: string) {
  return value.replace(/\/+$/, '');
}

export function createCmsClient(options: CmsClientOptions) {
  const request = options.fetch ?? globalThis.fetch;
  const credentials = options.credentials ?? 'same-origin';
  const root = `${baseUrl(options.baseUrl)}/api/cms/v1`;

  async function get<T>(path: string): Promise<T> {
    const response = await request(`${root}${path}`, {
      headers: { Accept: 'application/json' },
      credentials,
    });
    if (!response.ok) throw new Error(`cms_request_failed:${response.status}`);
    return response.json() as Promise<T>;
  }

  return {
    site: () => get<CmsResponse<CmsSite>>('/site'),
    boards: () => get<CmsResponse<CmsBoard[]>>('/boards'),
    boardAccessOffers: () => get<CmsResponse<CmsBoardAccessOffer[]>>('/board-access'),
    myBoards: () => get<CmsResponse<CmsBoard[]>>('/boards/me'),
    posts: (board: string, options: { page?: number; pageSize?: number; q?: string; fields?: Record<string,string>; facets?: string[]; sortField?: string; sortDirection?: 'asc'|'desc' } = {}) => {
      const query = new URLSearchParams();
      if (options.page) query.set('page', String(options.page));
      if (options.pageSize) query.set('pageSize', String(options.pageSize));
      if (options.q) query.set('q', options.q);
      for (const [key,value] of Object.entries(options.fields||{})) query.set('field.'+key,value);
      if (options.facets?.length) query.set('facets',options.facets.join(','));
      if (options.sortField) query.set('sortField',options.sortField);
      if (options.sortDirection) query.set('sortDirection',options.sortDirection);
      const suffix = query.size ? `?${query}` : '';
      return get<CmsPaginatedResponse<CmsPostSummary>>(`/boards/${encodeURIComponent(board)}/posts${suffix}`);
    },
    post: (board: string, slug: string) => get<CmsResponse<CmsPost>>(
      `/boards/${encodeURIComponent(board)}/posts/${encodeURIComponent(slug)}`,
    ),
    products: () => get<CmsResponse<CmsProduct[]>>('/products'),
    product: (slug: string) => get<CmsResponse<CmsProductDetail>>(`/products/${encodeURIComponent(slug)}`),
    courseCategories: () => get<CmsResponse<{name:string;slug:string}[]>>('/course-categories'),
    courses: (options: {q?:string;subject?:string;category?:string;level?:string;page?:number;catalog?:'storefront'}={}) => {
      const query=new URLSearchParams();
      for(const [key,value] of Object.entries(options))if(value!==undefined&&value!=='')query.set(key,String(value));
      return get<CmsPaginatedResponse<CmsCourse>>(`/courses?${query}`);
    },
    course: (slug:string)=>get<CmsResponse<CmsCourseDetail>>(`/courses/${encodeURIComponent(slug)}`),
    lesson: (slug:string,id:string)=>get<CmsResponse<CmsLearningLesson>>(`/courses/${encodeURIComponent(slug)}/lessons/${encodeURIComponent(id)}`),
    myCourses: ()=>get<CmsResponse<CmsEnrollment[]>>('/me/courses'),
    forms: (kind?:'generic'|'consultation'|'event')=>get<CmsResponse<CmsFormSummary[]>>('/forms'+(kind?'?kind='+kind:'')),
    form: (slug:string)=>get<CmsResponse<CmsForm>>(`/forms/${encodeURIComponent(slug)}`),
  };
}

export { videoEmbed } from './video.ts';
