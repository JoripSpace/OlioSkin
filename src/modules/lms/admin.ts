import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { richTextLength, sanitizeRichText } from '../posts/rich-text.ts';
import { courseTitleWithPasses, coursePassNamesSql } from '../shop/course-passes.ts';
import { courseCategoryStatements, courseFreeConfirm, courseProductStatus, courseSalePlan, courseStatusLabels, passesFollowCourse, type CourseStatus } from './sales.ts';
import { readProductCategoryOptions, type ProductCategoryOption } from '../shop/categories.ts';
import { Hono, type Context } from 'hono';

import { bodyLimit } from 'hono/body-limit';
import { auditFor } from '../../admin/audit.ts';
import { requireEnabledModule, requireModulePage, requireApiPermission, requirePagePermission } from '../../admin/access.ts';
import { cloudflareStreamSignedEmbed, validateCloudflareStreamSigningKey, videoEmbed, videoProviderFor, type CloudflareStreamSigningKey, type VideoProvider } from '../../cms/video.ts';
import { draftLessonQuiz, lessonQuizStatements, parseLessonQuiz, registerLmsAssessmentAdminPages } from './assessment-admin.ts';
import { registerLmsLearningAdminPages } from './learning-admin.ts';
import { courseCatalogHref, coursePassHref, productCategoriesHref } from '../../admin/modules.ts';
import { hasPermission } from '../../admin/permissions.ts';
import { syncMediaUsage } from '../../admin/media.ts';
import { integerValue, optionalTextValue, readJson, requiredText, slugValue } from '../../lib/validation.ts';
import { decryptJson, encryptJson, isSameOrigin, randomHex } from '../../security.ts';
import { adminLayout, adminViewOnSiteLink, adminListStatus, adminStatusReason, adminListFilters, adminListHeading, adminSearchField, adminToggle, formatDate, pagination, renderAdminPage, richDocumentEditor, featuredImageField } from '../../admin/ui.ts';
import type { AppEnv } from '../../types.ts';
import { siteConfig } from '../../site-config.ts';
import { grantEnrollment, setEnrollmentStatus, setEnrollmentPeriod } from './service.ts';

type CourseRow={pass_names?:string;id:string;slug:string;title:string;description:string;status:'draft'|'published'|'archived';access_type:'free'|'paid';image_key:string|null;created_at:number;updated_at:number;lesson_count?:number;enrollment_count?:number;subject?:string;level?:string;instructor?:string;duration_days?:number|null;price_label?:string;product_price?:number;product_status?:string;linked_course_count?:number;product_is_pass?:number;product_id?:string|null};
type LessonRow={id:string;course_id:string;title:string;content:string;sort_order:number;status:'draft'|'published';archived:number;is_required:number;video_url?:string;duration_seconds?:number;is_preview?:number;created_at:number;updated_at:number};
const lmsVideoProviders:readonly VideoProvider[]=(siteConfig as typeof siteConfig & {lmsVideoProviders?:readonly VideoProvider[]}).lmsVideoProviders??['youtube','vimeo'];
const CLOUDFLARE_STREAM_SETTING_KEY='lms_cloudflare_stream_signing';
const videoProviderLabels:Record<VideoProvider,string>={'youtube':'YouTube','vimeo':'Vimeo','cloudflare-stream':'Cloudflare Stream'};
const videoProviderFieldName=(provider:VideoProvider)=>`video_${provider.replaceAll('-','_')}_url`;

// The price column and the free-publish confirmation share one reading of the sale setup.
function courseSaleState(item:CourseRow){
  if(item.product_is_pass)return {label:tAdmin('수강권 전용'),becomesFree:false};
  if(item.product_price!=null)return {label:item.product_price.toLocaleString('ko-KR')+tAdmin('원'),becomesFree:false};
  return {label:tAdmin('무료'),becomesFree:item.access_type==='paid'};
}

export function coursesPage(items:CourseRow[],page:number,total:number,pageSize:number,search='',access='',canManage=false,pass='') {
  const filtered=Boolean(search||access||pass);
  return adminLayout(tAdmin('강의 목록'),html`
    ${adminListHeading(tAdmin('강의 목록'),tAdmin('강의를 만들고 영상·차시, 수강 방식과 판매 조건을 관리합니다.'),total,html`<a class="button" href="/admin/lms/courses/new">강의 등록</a>${lmsVideoProviders.includes('cloudflare-stream')?html`<a class="button ghost" href="/admin/lms/video-settings">영상 설정</a>`:''}`)}
    <section class="panel admin-list-panel">
      ${adminListFilters('/admin/lms',adminSearchField('course-search',search,tAdmin('강의명 또는 주소'),tAdmin('강의 검색')), html`<select name="access" aria-label="수강 방식"><option value="">모든 수강 방식</option><option value="free"${access==='free'?html` selected`:''}>무료 수강</option><option value="paid"${access==='paid'?html` selected`:''}>유료 판매</option></select><select name="pass" aria-label="수강권 포함 여부"><option value="">모든 강의</option><option value="included"${pass?html` selected`:''}>수강권에 포함된 강의</option></select>`,filtered?'/admin/lms':'')}
      ${items.length?html`<div class="admin-table-wrap"><table class="admin-table">
        <thead><tr><th class="admin-title-cell">강의</th><th>상태</th><th>판매 가격</th><th>수강생</th><th>영상·차시</th><th>동작</th></tr></thead>
        <tbody>${items.map(item=>{
          const href='/admin/lms/courses/'+item.id;
          const lessonCount=item.lesson_count??0;
          const sale=courseSaleState(item);
          return html`<tr>
            <td data-label="강의" class="admin-title-cell"><a class="table-title" href=${href}>${courseTitleWithPasses(item.title,item.pass_names)}<small>/${item.slug}</small></a></td>
            <td data-label="상태">${adminListStatus(item.status,item.title,courseStatusLabels,canManage ? '/api/admin/lms/courses/'+encodeURIComponent(item.id)+'/status' : '',{tone:item.status==='published'?'on':'off',confirm:sale.becomesFree?{published:courseFreeConfirm}:undefined})}</td>
            <td data-label="판매 가격">${sale.label}</td>
            <td data-label="수강생">${item.enrollment_count??0}명</td>
            <td data-label="영상·차시"><a class="table-action" href=${href+'?tab=lessons'}>${lessonCount?lessonCount+tAdmin('개 차시 보기'):tAdmin('차시 추가')}</a></td>
            <td data-label="동작"><div class="table-row-actions"><a class="table-action" href=${href}>편집</a><button class="table-action danger" type="button" data-course-delete data-id="${item.id}" data-title="${item.title}" data-lessons="${lessonCount}" data-enrollments="${item.enrollment_count??0}">삭제</button></div></td>
          </tr>`;
        })}</tbody>
      </table></div>`:html`<div class="empty admin-empty"><strong>${filtered?tAdmin('검색 조건에 맞는 강의가 없습니다.'):tAdmin('등록된 강의가 없습니다.')}</strong><p>${filtered?tAdmin('검색어나 수강 방식 필터를 바꿔보세요.'):tAdmin('강의를 등록하면 영상과 차시를 추가할 수 있습니다.')}</p></div>`}
      ${pagination('/admin/lms',{page,total,pageSize,q:search,access,pass})}
    </section>`,'/admin/lms');
}

async function readCloudflareStreamSigningKey(db:D1Database,encryptionKey:string):Promise<CloudflareStreamSigningKey|null>{
  const row=await db.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(CLOUDFLARE_STREAM_SETTING_KEY).first<{setting_value:string}>();
  if(!row?.setting_value)return null;
  try{
    const settings=await decryptJson<CloudflareStreamSigningKey>(row.setting_value,encryptionKey);
    return await validateCloudflareStreamSigningKey(settings.keyId,settings.jwk)?settings:null;
  }catch{return null;}
}

function cloudflareStreamSettingsPage(settings:CloudflareStreamSigningKey|null,status:string){
  const statusMessage=status==='saved'?tAdmin('Cloudflare Stream 서명 키를 저장했습니다.'):status==='cleared'?tAdmin('저장된 서명 키를 삭제했습니다.'):status==='invalid'?tAdmin('키 ID와 개인 JWK를 확인해 주세요. Cloudflare에서 같은 서명 키로 받은 값을 입력해야 합니다.'):'';
  return adminLayout(tAdmin('영상 설정'),html`<div class="admin-page admin-lms-video-settings"><div class="admin-breadcrumb"><a href="/admin/lms">강의 관리</a><span>/</span><span>영상 설정</span></div><div class="admin-page-heading"><div><h2>영상 설정</h2><p class="muted">Cloudflare Stream 영상을 재생할 때 사용할 서명 키를 관리합니다.</p></div><a class="button ghost small" href="/admin/lms">강의 목록</a></div>
    <section class="panel editor-panel"><div class="panel-heading"><div><h3>Cloudflare Stream</h3><p class="muted">상태: <strong>${settings?tAdmin('서명 키 등록됨'):tAdmin('설정 필요')}</strong></p></div></div>
      ${statusMessage?html`<p class="form-message" role="status">${statusMessage}</p>`:''}
      <p class="muted">Cloudflare Stream에서 서명 키를 만든 뒤 키 ID와 base64 JWK를 입력하세요. 개인 키는 암호화해 저장하며 다시 표시하지 않습니다. 기존 키를 유지하려면 개인 JWK를 비워 두세요.</p>
      <form id="stream-settings-form" method="post" action="/admin/lms/video-settings"><input type="hidden" name="action" value="save"/><div class="field-grid admin-settings-grid"><div class="field"><label for="stream-key-id">서명 키 ID</label><input id="stream-key-id" name="keyId" value=${settings?.keyId??''} maxlength="128" autocomplete="off" required/></div><div class="field"><label for="stream-key-jwk">개인 JWK</label><textarea id="stream-key-jwk" name="jwk" maxlength="12000" rows="4" autocomplete="off" placeholder="Cloudflare에서 받은 base64 JWK를 붙여넣으세요"></textarea><small>입력한 키는 서버에서 검증하고 암호화해 저장합니다.</small></div></div><div class="form-actions"><button class="button" type="submit">서명 키 저장</button></div></form>
      ${settings?html`<form class="form-actions" method="post" action="/admin/lms/video-settings"><input type="hidden" name="action" value="clear"/><button class="button ghost small" type="submit">서명 키 삭제</button></form>`:''}
    </section>
    <section class="panel editor-panel"><h3>Cloudflare에서 준비할 항목</h3><ol class="admin-instruction-list"><li>Stream 설정에서 서명 키를 생성하고 키 ID와 base64 JWK를 안전하게 복사합니다.</li><li>재생할 각 영상에서 <code>Require signed URLs</code>를 켭니다. 이 설정이 꺼져 있으면 원본 영상 ID로도 공개 재생될 수 있습니다.</li><li>차시 편집에서 <code>Cloudflare Stream</code>을 선택하고 iframe 주소를 붙여넣습니다.</li></ol><a class="table-action" href="https://developers.cloudflare.com/stream/viewing-videos/securing-your-stream/" target="_blank" rel="noopener">Cloudflare Stream 서명 URL 안내</a></section>
  </div>`,'/admin/lms');
}

type CourseEditorOptions = { tab?: string; created?: boolean; canSell?: boolean; fromShop?: boolean; freeFromShop?: boolean; categories?: ProductCategoryOption[]; categoryIds?: string[] };

export function courseEditorPage(item?: CourseRow, lessons: LessonRow[] = [], {
  tab = 'basic', created = false, canSell = false, fromShop = false, freeFromShop = false, categories = [], categoryIds = [],
}: CourseEditorOptions = {}) {
  const editing = Boolean(item);
  const formId = 'course-editor-form';
  const listHref = fromShop ? courseCatalogHref : '/admin/lms';
  const newVod = fromShop && !editing && !freeFromShop;
  // One registration screen: the sale price decides whether a course is paid or free.
  const createTitle = tAdmin('강의 등록');
  const paid = !editing || item?.access_type === 'paid';
  const sharedSale = Boolean(item?.product_is_pass);
  const tabs = [['basic', '강의 정보'], ['lessons', '영상·차시']];
  const activeTab = tabs.some(([id]) => id === tab) ? tab : 'basic';
  const settingsTab = activeTab !== 'lessons';
  const panel = (id: string) => html`role="tabpanel" aria-labelledby=${'course-tab-' + id} data-course-panel=${id}${activeTab === id ? '' : html` hidden`}`;
  const nextOrder = Math.min(1_000_000, Math.max(0, ...lessons.map(lesson => lesson.sort_order)) + 1);
  return adminLayout(editing ? tAdmin('강의 편집') : createTitle, html`<div class="course-editor-shell" data-course-editor>
    <div class="admin-breadcrumb"><a href=${listHref}>${tAdmin('강의 목록')}</a><span>/</span><span>${item?.title ?? createTitle}</span></div>
    <div class="admin-editor-heading"><div><h2>${item?.title ?? createTitle}</h2>${item ? html`<p><a class="text-link" href=${'/admin/lms/learning?course=' + encodeURIComponent(item.id)}>수강생 보기</a></p>` : ''}</div>
      <div class="admin-editor-heading-actions product-editor-actions">
        <a class="button ghost" href=${listHref}>목록으로</a>
        ${adminViewOnSiteLink(item?.status === 'published' ? '/courses/' + encodeURIComponent(item.slug) : null)}
        <button class="button" type="submit" form=${formId} data-course-save${editing && !settingsTab ? html` hidden` : ''}>${tAdmin(editing?'변경사항 저장':'강의 등록')}</button>
      </div>
    </div>
    ${created ? html`<span data-course-created hidden></span>` : ''}
    <nav class="course-editor-tabs" role="tablist" aria-label="강의 편집 항목">${tabs.map(([id, label]) => html`
      <button id=${'course-tab-' + id} type="button" role="tab" data-course-tab=${id} aria-controls=${'course-panel-' + id}
        aria-selected=${activeTab === id ? 'true' : 'false'} tabindex=${activeTab === id ? '0' : '-1'}>${tAdmin(label)}</button>`)}</nav>
    <form id=${formId} class="admin-editor-form course-settings-form product-registration" data-course-form data-course-settings-form${fromShop ? html` data-course-from-shop` : ''}${paid && canSell && !sharedSale ? html` data-course-free-confirm="${courseFreeConfirm}"` : ''} data-id="${item?.id ?? ''}"${settingsTab ? '' : html` hidden`}>
      <div class="admin-editor-layout course-basic-layout" id="course-panel-basic" ${panel('basic')}>
        <div class="admin-editor-main">
          <div class="field editor-title-field"><label for="course-title">강의명</label><input id="course-title" name="title" value="${item?.title ?? ''}" maxlength="150" placeholder="강의명을 입력하세요" required/></div>
          <div class="field editor-description-field"><label for="course-description">강의 설명</label>${richDocumentEditor(item?.description, 'description', 'course-description', '강의 설명', { featuredImage: true })}</div>
        </div>
        <aside class="admin-inspector">
          <section id="course-sale-settings" class="panel editor-status-panel learning-sale-panel">
            <div class="field-grid">
              <div class="field"><label for="course-status">상태</label><select id="course-status" name="status">${Object.entries(courseStatusLabels).filter(([value]) => editing || value !== 'archived').map(([value, label]) => html`<option value=${value}${(item?.status ?? 'draft') === value ? html` selected` : ''}>${tAdmin(label)}</option>`)}</select>
                <small>판매 중인 강의만 사이트 강의 목록에 나옵니다. 판매를 종료해도 이미 수강 중인 학생은 계속 볼 수 있습니다.</small></div>
              ${sharedSale ? html`<div class="field full editor-note course-bundle-note"><strong>${tAdmin((item?.linked_course_count ?? 0) > 1 ? '이 강의는 묶음 수강권으로 판매됩니다.' : '이 강의는 수강권으로 판매됩니다.')}</strong>${item?.product_id ? html`<a class="button ghost small" href=${coursePassHref(item.product_id)}>수강권 편집</a>` : ''}</div>`
              : canSell ? html`<div class="field"><label for="course-sale-price">판매 가격 (원)</label>
                  <input id="course-sale-price" name="sale_price" type="number" min="0" max="1000000000" value="${item?.product_id ? item.product_price ?? '' : ''}" placeholder="비우면 무료" data-course-sale-price/>
                  <small>비워 두면 무료 강의입니다.</small></div>` : ''}
              ${categories.length || canSell ? html`<fieldset class="field full course-category-fields" data-course-category-fields>
                  <legend>카테고리</legend><div class="course-category-options">${categories.map(category => html`
                    <label class="check-row"><input type="checkbox" name="category_ids" value="${category.id}"${categoryIds.includes(category.id) ? html` checked` : ''} /> ${category.name}</label>`)}</div>
                  ${canSell ? html`<a href=${productCategoriesHref('vod')} target="_blank" rel="noopener">강의 카테고리 관리</a>` : ''}
                </fieldset>` : ''}
              <div class="field"><label for="course-duration">수강기간 (일)</label>
                <input id="course-duration" name="duration_days" type="number" min="1" max="3650" value="${String(item?.duration_days ?? '')}"/>
                <small>비워 두면 기간 제한이 없습니다. 변경한 기간은 새 수강생부터 적용됩니다.</small>
              </div>
            </div>
          </section>
          <section class="panel course-address-panel" aria-labelledby="course-address-heading">
            <div class="panel-heading"><h3 id="course-address-heading">강의 주소</h3></div>
            ${editing ? html`<div class="field">
              <label for="course-slug">주소 (영문)</label><input id="course-slug" name="slug" value="${item!.slug}" pattern="[a-z0-9\\-]+" required/>
              <small>공개 강의 페이지 주소에 쓰입니다. 주소를 바꾸면 기존 링크도 바뀝니다.</small>
            </div>` : html`<div class="field"><label for="course-slug">주소 (영문)</label><input id="course-slug" placeholder="비우면 자동 생성" readonly/>
              <small>강의명으로 주소를 자동 생성합니다. 등록 후 강의 편집에서 변경할 수 있습니다.</small></div>`}
          </section>
          <section class="panel image-panel course-media-panel" aria-labelledby="course-image-heading">
            <div class="panel-heading"><h3 id="course-image-heading">대표 이미지</h3></div>
            ${featuredImageField(item?.image_key)}
          </section>
          ${editing ? html`<div class="course-editor-danger-actions">
            <button class="button danger small" type="button" data-course-delete data-id="${item!.id}" data-title="${item!.title}" data-lessons="${String(lessons.length)}" data-redirect="${listHref}">강의 삭제</button>
          </div>` : ''}
        </aside>
      </div>
    </form>
    <section class="panel editor-panel course-editor-panel course-lessons-panel" id="course-panel-lessons" ${panel('lessons')} data-lesson-batch data-course-id="${item?.id ?? ''}">
      <div class="panel-heading"><div><h3>영상·차시</h3>${editing ? '' : html`<p class="muted">추가한 차시는 강의와 함께 저장됩니다.</p>`}</div><div class="admin-heading-actions"><button class="button ghost" type="button" data-lesson-add>새 차시 추가</button>${editing ? html`<button class="button" type="button" data-lesson-batch-save>차시 변경사항 저장</button>` : ''}</div></div>
      <div class="lesson-list" data-lesson-list>${lessons.map(lesson => lessonForm(item!.id, lesson))}</div>
      <div class="empty admin-empty lesson-empty"><strong>${tAdmin('아직 등록된 차시가 없습니다.')}</strong><p>${tAdmin('새 차시 추가를 눌러 영상과 학습 내용을 등록하세요.')}</p></div>
      <template data-lesson-template>${lessonForm(item?.id ?? '', undefined, true, nextOrder)}</template>
    </section>
  </div>`, fromShop ? '/admin/shop' : item ? '/admin/lms/courses/' + item.id : '/admin/lms/courses/new');
}

function lessonForm(courseId:string,item?:LessonRow,open=false,nextOrder=1){
  const editorId='lesson-content-'+(item?.id??'batch-new');
  const detectedProvider=videoProviderFor(item?.video_url??'');
  const selectedProvider=detectedProvider&&lmsVideoProviders.includes(detectedProvider)?detectedProvider:'none';
  return html`<details class="lesson-item"${open?html` open`:''}>
    <summary><div><strong data-lesson-summary>${item ? `${item.sort_order}. ${item.title}` : tAdmin('새 차시 추가')}</strong><small data-lesson-state>${item ? `${item.status==='published'?tAdmin('공개'):tAdmin('임시저장')} · ${item.is_required?tAdmin('필수 차시'):tAdmin('선택 차시')}${item.is_preview?tAdmin(' · 무료 맛보기'):''}` : tAdmin('제목, 영상과 본문을 입력해 차시를 추가합니다.')}</small></div><span class="lesson-item-chevron" aria-hidden="true"></span></summary>
    <form class="lesson-editor" data-lesson-form data-course-id="${courseId}" data-id="${item?.id??''}">
      <div class="field-grid">
        <div class="field"><label>차시명</label><input name="title" value="${item?.title??''}" maxlength="150" required/></div>
        <div class="field"><label>정렬 순서</label><input name="sort_order" type="number" min="0" max="1000000" value="${String(item?.sort_order??nextOrder)}" required/></div>
      </div>
      <div class="lesson-publish-options">${adminToggle('published',item?.status==='published',tAdmin('차시 공개'))}${adminToggle('is_required',item?.is_required!==0,tAdmin('수료에 필요한 필수 차시'))}${adminToggle('is_preview',item?.is_preview===1,tAdmin('로그인 없이 공개하는 맛보기'))}</div>
      <div class="lesson-video-block">
        <fieldset class="lesson-video-settings field"><legend>영상 서비스</legend><div class="lesson-video-options"><label class="lesson-video-option"><input type="radio" name="video_provider" value="none"${selectedProvider==='none'?html` checked`:''}/><span>영상 없음</span></label>${lmsVideoProviders.map(provider=>html`<label class="lesson-video-option"><input type="radio" name="video_provider" value="${provider}"${selectedProvider===provider?html` checked`:''}/><span>${tAdmin(videoProviderLabels[provider])}</span></label>`)}</div>
        </fieldset>
        <div class="field-grid lesson-video-details-grid">
          <div class="field lesson-video-provider-panels">${lmsVideoProviders.map(provider=>{
            const inputName=videoProviderFieldName(provider);
            const inputId=`${editorId}-video-${provider}`;
            const value=selectedProvider===provider?item?.video_url??'':'';
            const help=provider==='cloudflare-stream'
              ? html`<small>Cloudflare Stream의 iframe 주소를 붙여넣으세요. 재생에는 서명 키 설정이 필요합니다. <a href="/admin/lms/video-settings">영상 설정 열기</a></small>`
              : html`<small>${tAdmin(videoProviderLabels[provider])}의 공유 또는 재생 주소를 붙여넣으세요.</small>`;
            return html`<div class="field lesson-video-provider-panel" data-video-provider-panel="${provider}"><label for="${inputId}">${tAdmin(videoProviderLabels[provider])} 영상 주소</label><input id="${inputId}" name="${inputName}" type="url" value="${value}" maxlength="500"${selectedProvider===provider?html` required`:html` disabled`} placeholder="${provider==='cloudflare-stream'?tAdmin('https://customer-….cloudflarestream.com/영상ID/iframe'):provider==='vimeo'?'https://vimeo.com/…':'https://www.youtube.com/watch?v=…'}"/>${help}</div>`;
          })}</div>
        <div class="field"><label>영상 길이 (초)</label><input name="duration_seconds" type="number" min="0" max="86400" value="${String(item?.duration_seconds??0)}"${selectedProvider==='none'?html` disabled`: ''}/></div>
      </div>
      </div>
      <div class="field lesson-body-field"><label for="${editorId}">차시 내용</label>${richDocumentEditor(item?.content??'','content',editorId,'차시 내용',{ allowImages: true })}</div>
      <div class="row-actions lesson-actions">${item
        ? html`<a class="button ghost" href="${`/admin/lms/courses/${courseId}/lessons/${item.id}/assessment`}">퀴즈 편집</a>`
        : html`<button class="button ghost" type="button" data-lesson-quiz-toggle aria-expanded="false" aria-controls="${editorId}-quiz">퀴즈 편집</button>`}
        ${courseId ? html`<button type="submit" hidden></button>` : ''}
        <button class="button danger" type="button" data-lesson-delete data-course-id="${courseId}" data-id="${item?.id ?? ''}"${item?.archived ? html` disabled` : ''}>${item?.archived ? tAdmin('보관됨') : tAdmin('삭제')}</button>
      </div>
      ${item ? '' : draftLessonQuiz(editorId)}
      <div class="form-message" data-form-message></div>
    </form>
  </details>`;
}

function enrollmentsPage(course:CourseRow,items:Array<{id:string;name:string;email:string;status:string;enrolled_at:number;starts_at:number|null;expires_at:number|null;completed_count:number;lesson_count:number}>,page:number,total:number,pageSize:number,canManage=false){return adminLayout(tAdmin('수강생 관리'),html`<div class="admin-breadcrumb"><a href=${`/admin/lms/courses/${course.id}`}>${course.title}</a><span>/</span><span>수강생</span></div><div class="admin-page-heading"><div><h2>수강생 관리</h2><p class="muted">수강권 지급·취소와 필수 차시 진도를 확인합니다.</p></div></div><section class="panel"><form data-enrollment-grant data-course-id=${course.id}><div class="field"><label for="grant-user">회원 ID</label><input id="grant-user" name="userId" maxlength="32" required/><small>회원 상세 화면의 ID를 입력합니다.</small></div><button class="button small" type="submit">수강권 지급</button><div class="form-message" data-form-message></div></form></section><section class="panel admin-list-panel">${items.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">회원</th><th>상태</th><th>진도</th><th>지급일</th><th>처리</th></tr></thead><tbody>${items.map(item=>html`<tr><td data-label="회원" class="admin-title-cell"><strong>${item.name}</strong><small>${item.email}</small></td><td data-label="상태">${adminListStatus(item.status,item.name,{active:'활성',cancelled:'취소',completed:'수료'},canManage ? '/api/admin/lms/enrollments/'+encodeURIComponent(item.id)+'/status' : '',{locked:['completed'],fields:adminStatusReason(),tone:item.status==='cancelled'?'off':'on'})}</td><td data-label="진도">${item.completed_count} / ${item.lesson_count}</td><td data-label="지급일">${formatDate(item.enrolled_at)}</td><td data-label="처리">${canManage?periodEditor(item):''}</td></tr>`)}</tbody></table></div>`:html`<div class="empty admin-empty"><strong>수강생이 없습니다.</strong></div>`}${pagination(`/admin/lms/courses/${course.id}/enrollments`,{page,total,pageSize})}</section>`,'/admin/lms');}

export function registerLmsAdminPages(app:Hono<AppEnv>){registerLmsAssessmentAdminPages(app);registerLmsLearningAdminPages(app);app.get('/admin/lms',async c=>{
  const denied=await requireModulePage(c,'lms');if(denied)return denied;
  if(c.req.query('drawer')==='add')return c.redirect('/admin/lms/courses/new',302);
  const page=Math.max(1,Number.parseInt(c.req.query('page')||'1',10)||1),pageSize=30;
  const search=(c.req.query('q')??'').trim().slice(0,100);
  const requestedAccess=c.req.query('access');
  const access=requestedAccess==='free'||requestedAccess==='paid'?requestedAccess:'';
  const pass=c.req.query('pass')==='included'?'included':'';
  const filter="WHERE (?='' OR c.title LIKE ? OR c.slug LIKE ?) AND (?='' OR c.access_type=?)"
    + (pass ? ` AND json_array_length(${coursePassNamesSql('c.id')})>0` : '');
  const args=[search,'%'+search+'%','%'+search+'%',access,access];
  const [list,count]=await Promise.all([
    c.env.DB.prepare(`SELECT c.*,p.price AS product_price,p.status AS product_status,COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=p.id),0) product_is_pass,${coursePassNamesSql('c.id')} pass_names,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.archived=0) AS lesson_count,
      (SELECT COUNT(*) FROM enrollments e WHERE e.course_id=c.id) AS enrollment_count
      FROM courses c LEFT JOIN products p ON p.id=(SELECT cp.product_id FROM course_products cp WHERE cp.course_id=c.id ORDER BY COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=cp.product_id),0),cp.product_id LIMIT 1)
      ${filter} ORDER BY c.created_at DESC,c.id DESC LIMIT ? OFFSET ?`).bind(...args,pageSize,(page-1)*pageSize).all<CourseRow>(),
    c.env.DB.prepare(`SELECT COUNT(*) AS count FROM courses c ${filter}`).bind(...args).first<{count:number}>(),
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'), () => renderAdminPage(c.get('enabledModuleIds'), () => coursesPage(list.results,page,Number(count?.count??0),pageSize,search,access,hasPermission(c.get('adminActor').role,'lms.manage'),pass))));
});
const fromShop = (c: Context<AppEnv>) => c.req.query('from') === 'shop' && c.get('enabledModuleIds').has('shop') && hasPermission(c.get('adminActor').role, 'shop.read');
app.get('/admin/lms/courses/new',async c=>{
  const denied=await requireModulePage(c,'lms');if(denied)return denied;
  const canSell=c.get('enabledModuleIds').has('shop')&&hasPermission(c.get('adminActor').role,'shop.manage');
  const freeFromShop=c.req.query('access')==='free';
  const shopEntry=fromShop(c)&&(canSell||freeFromShop);
  const categories=await readProductCategoryOptions(c.env.DB,'vod');
  return c.html(withAdminLocale(c.get('adminLocale'),()=>renderAdminPage(c.get('enabledModuleIds'),()=>courseEditorPage(undefined,[],{tab:c.req.query('tab'),canSell,fromShop:shopEntry,freeFromShop,categories}))));
});
app.get('/admin/lms/courses/:id/enrollments',async c=>{const denied=await requireModulePage(c,'lms');if(denied)return denied;const course=await c.env.DB.prepare(`SELECT c.*,(SELECT p.price FROM products p JOIN course_products cp ON cp.product_id=p.id WHERE cp.course_id=c.id ORDER BY COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=cp.product_id),0),cp.product_id LIMIT 1) product_price,(SELECT p.status FROM products p JOIN course_products cp ON cp.product_id=p.id WHERE cp.course_id=c.id ORDER BY COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=cp.product_id),0),cp.product_id LIMIT 1) product_status FROM courses c WHERE c.id=?`).bind(c.req.param('id')).first<CourseRow>();if(!course)return c.notFound();const page=Math.max(1,Number.parseInt(c.req.query('page')||'1',10)||1),pageSize=30;const[list,count]=await Promise.all([c.env.DB.prepare(`SELECT e.id,u.name,u.email,e.status,e.enrolled_at,e.starts_at,e.expires_at,COUNT(DISTINCT CASE WHEN l.is_required=1 THEN l.id END) lesson_count,COUNT(DISTINCT CASE WHEN l.is_required=1 AND lp.completed_at IS NOT NULL THEN l.id END) completed_count FROM enrollments e JOIN users u ON u.id=e.user_id LEFT JOIN lessons l ON l.course_id=e.course_id AND l.status='published' AND l.archived=0 LEFT JOIN lesson_progress lp ON lp.enrollment_id=e.id AND lp.lesson_id=l.id WHERE e.course_id=? GROUP BY e.id ORDER BY e.enrolled_at DESC LIMIT ? OFFSET ?`).bind(course.id,pageSize,(page-1)*pageSize).all<{id:string;name:string;email:string;status:string;enrolled_at:number;starts_at:number|null;expires_at:number|null;completed_count:number;lesson_count:number}>(),c.env.DB.prepare('SELECT COUNT(*) count FROM enrollments WHERE course_id=?').bind(course.id).first<{count:number}>()]);return c.html(withAdminLocale(c.get('adminLocale'), () => enrollmentsPage(course,list.results,page,Number(count?.count||0),pageSize,hasPermission(c.get('adminActor').role,'lms.manage'))));});app.get('/admin/lms/courses/:id',async c=>{
  const denied=await requireModulePage(c,'lms');if(denied)return denied;
  const id=c.req.param('id');
  const [item, lessons]=await Promise.all([
    c.env.DB.prepare(`SELECT c.*,p.id AS product_id,p.price product_price,p.status product_status,
      COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=p.id),0) product_is_pass,
      (SELECT COUNT(*) FROM course_products linked WHERE linked.product_id=p.id) linked_course_count
      FROM courses c LEFT JOIN products p ON p.id=(SELECT cp.product_id FROM course_products cp WHERE cp.course_id=c.id ORDER BY COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=cp.product_id),0),cp.product_id LIMIT 1)
      WHERE c.id=?`).bind(id).first<CourseRow>(),
    c.env.DB.prepare('SELECT * FROM lessons WHERE course_id=? ORDER BY archived,sort_order,created_at').bind(id).all<LessonRow>(),
  ]);
  if(!item)return c.notFound();
  const tab=c.req.query('tab');
  if(tab==='students')return c.redirect('/admin/lms/learning?course='+encodeURIComponent(id),302);
  const canSell=c.get('enabledModuleIds').has('shop')&&hasPermission(c.get('adminActor').role,'shop.manage');
  const [categories, assignments]=await Promise.all([
    readProductCategoryOptions(c.env.DB,'vod'),
    c.env.DB.prepare('SELECT category_id FROM course_category_assignments WHERE course_id=?').bind(id).all<{category_id:string}>(),
  ]);
  return c.html(withAdminLocale(c.get('adminLocale'),()=>renderAdminPage(c.get('enabledModuleIds'),()=>courseEditorPage(item,lessons.results,{
    tab,created:c.req.query('created')==='1',canSell,fromShop:fromShop(c),categories,categoryIds:assignments.results.map(row=>row.category_id),
  }))));
});}

type CourseInput={slug:string;title:string;description:string;status:string;accessType:string;imageKey:string;productId:string}&NonNullable<ReturnType<typeof courseExtraInput>>;
const courseInputError=(message:string)=>({message});
/** Validate course fields; an empty slug is allowed only when the server generates one on create. */
export function courseInputResult(data:Record<string,unknown>,allowEmptySlug:boolean):{input?:CourseInput;message?:string}{const rawSlug=String(data.slug??'').trim(),slug=rawSlug?slugValue(rawSlug):'',title=requiredText(data.title,2,150),description=optionalTextValue(data.description,30000),status=String(data.status||''),accessType=String(data.access_type||'free'),imageKey=optionalTextValue(data.image_key,250),productId=optionalTextValue(data.product_id,32);if(!title)return courseInputError('강의명을 2자 이상 150자 이하로 입력해 주세요.');if(slug===null)return courseInputError('강의 주소는 영문 소문자, 숫자, 하이픈(-)만 100자 이하로 입력해 주세요. 영상 주소는 차시 구성 탭에서 입력합니다.');if(!slug&&!allowEmptySlug)return courseInputError('강의 주소를 입력해 주세요.');const formatted=description===null?'':sanitizeRichText(description).replace(/<img\b[^>]*>/gi,'');if(description===null||richTextLength(formatted)>10000)return courseInputError('강의 설명은 10,000자 이하로 입력해 주세요.');if(!(status in courseStatusLabels)||!['free','paid'].includes(accessType))return courseInputError('상태와 수강 방식을 다시 선택해 주세요.');if(imageKey===null||productId===null)return courseInputError('대표 이미지 또는 연결 상품을 다시 선택해 주세요.');const extra=courseExtraInput(data);if(!extra)return courseInputError('과목, 수준, 강사, 수강 기간, 가격 표시 값을 확인해 주세요.');return{input:{slug,title,description:formatted,status,accessType,imageKey,productId,...extra}};}
export function courseSlugFromTitle(title:string){return title.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,80).replace(/-+$/,'')||'course';}
export async function uniqueCourseSlug(db:D1Database,base:string){const prefix=base.slice(0,90);const{results}=await db.prepare('SELECT slug FROM courses WHERE substr(slug,1,?)=?').bind(prefix.length,prefix).all<{slug:string}>();const used=new Set(results.map(row=>row.slug));if(!used.has(base))return base;for(let suffix=2;;suffix+=1){const ending='-'+suffix,candidate=base.slice(0,100-ending.length)+ending;if(!used.has(candidate))return candidate;}}
const isCourseSlugConflict=(error:unknown)=>/UNIQUE constraint failed: courses\.slug/i.test(String(error)+String((error as {cause?:unknown})?.cause??''));
const courseSlugConflict={error:'slug_conflict',message:'이미 사용 중인 강의 주소입니다. 다른 주소를 입력해 주세요.'};
const courseHasEnrollments=(count:number)=>({error:'course_has_enrollments',message:`수강 기록이 있는 강의(${count}명)는 삭제할 수 없습니다. 수강생의 학습 기록을 보존하려면 강의 편집에서 상태를 '판매 종료'로 바꿔 주세요.`});
function lessonInput(data:Record<string,unknown>){const title=requiredText(data.title,2,150),content=optionalTextValue(data.content,30000),sortOrder=integerValue(data.sort_order,0,1_000_000),status=String(data.status||''),required=data.is_required===true||data.is_required==='true';if(!title||content===null||sortOrder===null||!['draft','published'].includes(status))return null;const providerValue=String(data.video_provider??'');let videoUrl='';if(providerValue&&providerValue!=='none'){if(!lmsVideoProviders.includes(providerValue as VideoProvider))return null;const raw=optionalTextValue(data[videoProviderFieldName(providerValue as VideoProvider)],500);if(raw===null||!raw||videoProviderFor(raw)!==providerValue||!videoEmbed(raw,[providerValue as VideoProvider]))return null;videoUrl=raw;}else if(data.video_provider===undefined&&data.video_url!==undefined){const raw=optionalTextValue(data.video_url,500);if(raw===null)return null;if(raw){const provider=videoProviderFor(raw);if(!provider||!lmsVideoProviders.includes(provider)||!videoEmbed(raw,lmsVideoProviders))return null;videoUrl=raw;}}const duration=videoUrl?integerValue(data.duration_seconds??0,0,86400):0,preview=data.is_preview===true||data.is_preview==='true';if(duration===null)return null;const rawQuiz = data.quiz;
  const quiz = rawQuiz && typeof rawQuiz === 'object' && !Array.isArray(rawQuiz) ? parseLessonQuiz(rawQuiz as Record<string, unknown>) : null;
  return{title,content,sortOrder,status,required,videoUrl,duration,preview,quiz};}

function lessonCreateStatements(c: Context<AppEnv>, courseId: string, id: string, input: NonNullable<ReturnType<typeof lessonInput>>, now: number) {
  const statements = [c.env.DB.prepare('INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,created_at,updated_at,video_url,duration_seconds,is_preview) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(id,courseId,input.title,input.content,input.sortOrder,input.status,input.required?1:0,now,now,input.videoUrl,input.duration,input.preview?1:0),
    auditFor(c,'lesson.create','lesson',id,{courseId})];
  if (input.quiz) {
    const assessmentId = randomHex(16);
    statements.push(...lessonQuizStatements(c.env.DB,id,assessmentId,input.quiz,now),
      auditFor(c,'assessment.update','assessment',assessmentId,{courseId,lessonId:id,status:input.quiz.status,required:input.quiz.required}));
  }
  return statements;
}

function invalidLessonQuiz(c: Context<AppEnv>) {
  return c.json({error:'invalid_lesson_quiz',message:tAdmin('퀴즈 문제, 정답과 통과 조건을 확인해 주세요.',c.get('adminLocale'))},400);
}

export function registerLmsAdminApi(app:Hono<AppEnv>){
  app.patch('/api/admin/lms/enrollments/:id/period',async c=>{const denied=requireEnabledModule(c,'lms')||requireApiPermission(c,'enrollments.manage');if(denied)return denied;const data=await readJson(c.req);const result=await setEnrollmentPeriod(c.env.DB,c.req.param('id'),data.starts_at,data.expires_at,c.get('adminActor').username,String(data.reason||''));if(result.status===200)await auditFor(c,'enrollment.period','enrollment',c.req.param('id')).run();return c.json(result.body,result.status as 200|400|404);});
  app.post('/api/admin/lms/courses', bodyLimit({maxSize: 1_700_000}), async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const data=await readJson(c.req);const{input,message}=courseInputResult(data,true);if(!input)return c.json({error:'invalid_input',message},400);const drafts = data.lessons ?? (data.lesson === undefined ? [] : [data.lesson]);
    if (!Array.isArray(drafts) || drafts.length > 50) return c.json({error:'invalid_lessons',message:tAdmin('차시는 한 번에 최대 50개까지 저장할 수 있습니다.', c.get('adminLocale'))},400);
    const lessons: NonNullable<ReturnType<typeof lessonInput>>[] = [];
    for (const draft of drafts) {
      const lesson = draft && typeof draft === 'object' && !Array.isArray(draft) ? lessonInput(draft) : null;
      if (!lesson) return c.json({error:'invalid_lesson',message:tAdmin('차시명, 순서와 영상 주소를 확인해 주세요.', c.get('adminLocale'))},400);
      if (Object.hasOwn(draft, 'quiz') && !lesson.quiz) return invalidLessonQuiz(c);
      lessons.push(lesson);
    }
    const sale=await courseSalePlan(c.env.DB,input,data);if(sale.error)return c.json({error:'invalid_sale',message:sale.error},400);if(sale.needsShop){const saleDenied=requireEnabledModule(c,'shop');if(saleDenied)return saleDenied;}input.productId=sale.productId!;input.accessType=sale.accessType!;const generated=!input.slug,base=input.slug||courseSlugFromTitle(input.title);let id='';for(let attempt=0;;attempt+=1){input.slug=generated?await uniqueCourseSlug(c.env.DB,base):base;id=randomHex(16);const now=Date.now();const statements=[...sale.statements!,c.env.DB.prepare('INSERT INTO courses(id,slug,title,description,status,access_type,image_key,created_at,updated_at,subject,level,instructor,duration_days,price_label) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').bind(id,input.slug,input.title,input.description,input.status,input.accessType,input.imageKey||null,now,now,input.subject,input.level,input.instructor,input.durationDays,input.priceLabel),auditFor(c,'course.create','course',id,{status:input.status,accessType:input.accessType})];if(input.productId)statements.push(c.env.DB.prepare(`INSERT INTO course_products(course_id,product_id,created_at) VALUES(?,?,?) ON CONFLICT(course_id,product_id) DO NOTHING`).bind(id,input.productId,now));statements.push(...courseCategoryStatements(c.env.DB,id,sale.categoryIds));for (const lesson of lessons) statements.push(...lessonCreateStatements(c,id,randomHex(16),lesson,now));try{await c.env.DB.batch(statements);break;}catch(error){if(!isCourseSlugConflict(error))throw error;if(!generated||attempt===4)return c.json(courseSlugConflict,409);}}await syncMediaUsage(c.env.DB,input.imageKey,'course',id,'image');return c.json({ok:true,id},201);});
  app.patch('/api/admin/lms/courses/:id/status',async c=>{
    const denied=requireEnabledModule(c,'lms');if(denied)return denied;
    const id=c.req.param('id'),status=String((await readJson(c.req)).status);
    if(!Object.hasOwn(courseStatusLabels,status))return c.json({error:'invalid_status'},400);
    const db=c.env.DB,now=Date.now();
    // The course's own sale product follows the status; a paid course without any price opens as a free course.
    const ownProduct=`SELECT cp.product_id FROM course_products cp LEFT JOIN product_vod_details v ON v.product_id=cp.product_id WHERE cp.course_id=? AND COALESCE(v.is_pass,0)=0`;
    const results=await db.batch([
      db.prepare('UPDATE courses SET status=?,updated_at=? WHERE id=?').bind(status,now,id),
      db.prepare(`UPDATE products SET status=?,updated_at=? WHERE id IN (${ownProduct})`).bind(courseProductStatus[status as CourseStatus],now,id),
      db.prepare(`UPDATE courses SET access_type='free' WHERE id=? AND ?='published' AND access_type='paid'
        AND NOT EXISTS(SELECT 1 FROM course_products cp WHERE cp.course_id=courses.id)`).bind(id,status),
      ...passesFollowCourse(db,id,status),
    ]);
    if(!results[0].meta.changes)return c.json({error:'not_found'},404);
    await auditFor(c,'course.status','course',id,{status}).run();
    return c.json({ok:true});
  });
  app.patch('/api/admin/lms/courses/:id',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const data=await readJson(c.req);
    const current=await c.env.DB.prepare(`SELECT c.id,c.access_type,c.subject,c.level,c.instructor,c.price_label,
      (SELECT cp.product_id FROM course_products cp WHERE cp.course_id=c.id ORDER BY COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=cp.product_id),0),cp.product_id LIMIT 1) product_id FROM courses c WHERE c.id=?`)
      .bind(c.req.param('id')).first<{id:string;access_type:string;subject:string;level:string;instructor:string;price_label:string;product_id:string|null}>();
    if(!current)return c.json({error:'not_found'},404);
    const {input,message}=courseInputResult({...current,...data},false);
    if(!input)return c.json({error:'invalid_input',message},400);
    const sale=await courseSalePlan(c.env.DB,input,data,c.req.param('id'));if(sale.error)return c.json({error:'invalid_sale',message:sale.error},400);
    if(sale.needsShop){const saleDenied=requireEnabledModule(c,'shop');if(saleDenied)return saleDenied;}
    input.productId=sale.productId!;input.accessType=sale.accessType!;const now=Date.now();const statements=[c.env.DB.prepare('UPDATE courses SET slug=?,title=?,description=?,status=?,access_type=?,image_key=?,updated_at=?,subject=?,level=?,instructor=?,duration_days=?,price_label=? WHERE id=?').bind(input.slug,input.title,input.description,input.status,input.accessType,input.imageKey||null,now,input.subject,input.level,input.instructor,input.durationDays,input.priceLabel,c.req.param('id')),auditFor(c,'course.update','course',c.req.param('id'),{status:input.status,accessType:input.accessType})];statements.push(...sale.statements!,...courseCategoryStatements(c.env.DB,c.req.param('id'),sale.categoryIds),...passesFollowCourse(c.env.DB,c.req.param('id'),input.status));if(input.productId)statements.push(c.env.DB.prepare(`INSERT INTO course_products(course_id,product_id,created_at) VALUES(?,?,?) ON CONFLICT(course_id,product_id) DO NOTHING`).bind(c.req.param('id'),input.productId,now));let results:D1Result[];try{results=await c.env.DB.batch(statements);}catch(error){if(isCourseSlugConflict(error))return c.json(courseSlugConflict,409);throw error;}if(!results[0].meta.changes)return c.json({error:'not_found'},404);await syncMediaUsage(c.env.DB,input.imageKey,'course',c.req.param('id'),'image');return c.json({ok:true});});
  // Enrollments keep learner history, so only courses without them are deleted; lessons, quizzes and product links go with the course.
  app.delete('/api/admin/lms/courses/:id',async c=>{
    const denied=requireEnabledModule(c,'lms');if(denied)return denied;
    const db=c.env.DB,id=c.req.param('id');
    const course=await db.prepare('SELECT id,title FROM courses WHERE id=?').bind(id).first<{id:string;title:string}>();
    const notFound=()=>c.json({error:'not_found',message:'강의를 찾을 수 없습니다. 목록을 새로 고쳐 주세요.'},404);
    if(!course)return notFound();

    const orderRecord='SELECT 1 FROM order_item_course_snapshots WHERE course_id=?';
    const enrollmentRecord='SELECT 1 FROM enrollments WHERE course_id=?';
    const deletionConflict=async()=>{
      if(await db.prepare(orderRecord).bind(id).first()){
        return c.json({error:'course_has_orders',message:'주문 기록이 있는 강의는 삭제할 수 없습니다. 상태를 판매 종료로 바꿔 주세요.'},409);
      }
      const count=await db.prepare('SELECT COUNT(*) count FROM enrollments WHERE course_id=?').bind(id).first<{count:number}>();
      return Number(count?.count)>0 ? c.json(courseHasEnrollments(Number(count!.count)),409) : null;
    };
    const conflict=await deletionConflict();
    if(conflict)return conflict;

    // The course foreign key removes its product links. Pause any pass left without a course in the same transaction.
    const canDelete=`NOT EXISTS(${enrollmentRecord}) AND NOT EXISTS(${orderRecord})`;
    // The course's own sale product would be left as an orphan row in the course list, so it goes too while the link still exists.
    // A product with order history is archived instead; references without ON DELETE CASCADE are cleared first.
    const ownSale=(withoutOrders:boolean)=>`SELECT cp.product_id FROM course_products cp
      JOIN products p ON p.id=cp.product_id AND p.catalog_type='vod'
      LEFT JOIN product_vod_details v ON v.product_id=cp.product_id
      WHERE cp.course_id=? AND COALESCE(v.is_pass,0)=0
        AND NOT EXISTS(SELECT 1 FROM course_products other WHERE other.product_id=cp.product_id AND other.course_id<>cp.course_id)
        ${withoutOrders?'AND NOT EXISTS(SELECT 1 FROM order_items oi WHERE oi.product_id=cp.product_id)':''}`;
    const ownSaleStatement=(sql:string,withoutOrders=true)=>db.prepare(`${sql} IN (${ownSale(withoutOrders)}) AND ${canDelete}`).bind(id,id,id);
    const saleCleanup=[
      ownSaleStatement(`UPDATE products SET status='archived',updated_at=${Date.now()} WHERE id`,false),
      ...['cart_items','inventory_reservations','inventory_movements'].map(table=>ownSaleStatement(`DELETE FROM ${table} WHERE product_id`)),
      ownSaleStatement(`DELETE FROM media_usages WHERE owner_type='product' AND owner_id`),
      ownSaleStatement('DELETE FROM products WHERE id'),
    ];
    const results=await db.batch([
      ...saleCleanup,
      db.prepare(`UPDATE products SET status='draft',updated_at=? WHERE status='active'
        AND id IN (SELECT cp.product_id FROM course_products cp
          JOIN product_vod_details v ON v.product_id=cp.product_id AND v.is_pass=1
          WHERE cp.course_id=? AND NOT EXISTS (
            SELECT 1 FROM course_products remaining WHERE remaining.product_id=cp.product_id AND remaining.course_id<>cp.course_id
          ))
        AND ${canDelete}`).bind(Date.now(),id,id,id),
      db.prepare(`DELETE FROM lessons WHERE course_id=? AND ${canDelete}`).bind(id,id,id),
      db.prepare(`DELETE FROM courses WHERE id=? AND ${canDelete}`).bind(id,id,id),
      db.prepare(`DELETE FROM media_usages WHERE owner_type='course' AND owner_id=? AND NOT EXISTS(SELECT 1 FROM courses WHERE id=?)`).bind(id,id),
    ]);
    if(!results[saleCleanup.length+2].meta.changes)return (await deletionConflict())??notFound();
    await auditFor(c,'course.delete','course',id,{title:course.title}).run();
    return c.json({ok:true});
  });
  app.post('/api/admin/lms/courses/:courseId/lessons/batch', bodyLimit({maxSize: 1_700_000}), async c => {
    const denied = requireEnabledModule(c, 'lms');
    if (denied) return denied;
    const data = await readJson(c.req);
    const courseId = c.req.param('courseId');
    if (!Array.isArray(data.lessons) || data.lessons.length < 1 || data.lessons.length > 50) {
      return c.json({error:'invalid_lessons', message:tAdmin('차시는 한 번에 최대 50개까지 저장할 수 있습니다.', c.get('adminLocale'))}, 400);
    }
    const lessons = new Map<string, { input: NonNullable<ReturnType<typeof lessonInput>>; create: boolean }>();
    for (const raw of data.lessons) {
      const lesson = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
      const id = typeof lesson.id === 'string' ? lesson.id : '';
      const create = lesson.create === true;
      const input = lessonInput(lesson);
      if (!id || id.length > 128 || (create && !/^[a-f0-9]{32}$/.test(id)) || !input || lessons.has(id)) {
        return c.json({error:'invalid_lesson', message:tAdmin('차시명, 순서와 영상 주소를 확인해 주세요.', c.get('adminLocale'))}, 400);
      }
      if (Object.hasOwn(lesson, 'quiz') && (!create || !input.quiz)) return invalidLessonQuiz(c);
      lessons.set(id, { input, create });
    }
    const db = c.env.DB;
    if (!await db.prepare('SELECT id FROM courses WHERE id=?').bind(courseId).first()) return c.json({error:'not_found'},404);
    const ids = [...lessons.keys()];
    const rows = await db.prepare(`SELECT id,course_id FROM lessons WHERE id IN (${ids.map(() => '?').join(',')})`)
      .bind(...ids).all<{id:string;course_id:string}>();
    const existing = new Map(rows.results.map(row => [row.id, row.course_id]));
    const statements: D1PreparedStatement[] = [];
    const now = Date.now();
    for (const [id, {input, create}] of lessons) {
      if (existing.get(id) === courseId) {
        statements.push(db.prepare('UPDATE lessons SET title=?,content=?,sort_order=?,status=?,is_required=?,is_preview=?,updated_at=?,video_url=?,duration_seconds=? WHERE id=? AND course_id=?')
          .bind(input.title,input.content,input.sortOrder,input.status,input.required?1:0,input.preview?1:0,now,input.videoUrl,input.duration,id,courseId));
        statements.push(auditFor(c,'lesson.update','lesson',id,{courseId}));
      } else if (create && !existing.has(id)) {
        statements.push(...lessonCreateStatements(c,courseId,id,input,now));
      } else {
        return c.json({error:'lesson_not_found', message:tAdmin('저장할 차시를 찾을 수 없습니다.', c.get('adminLocale'))},404);
      }
    }
    await db.batch(statements);
    return c.json({ok:true});
  });
  app.post('/api/admin/lms/courses/:courseId/lessons',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const data=await readJson(c.req);const input=lessonInput(data);if(!input)return c.json({error:'invalid_input'},400);if(Object.hasOwn(data,'quiz')&&!input.quiz)return invalidLessonQuiz(c);const course=await c.env.DB.prepare('SELECT id FROM courses WHERE id=?').bind(c.req.param('courseId')).first();if(!course)return c.json({error:'not_found'},404);const id=randomHex(16),now=Date.now();await c.env.DB.batch(lessonCreateStatements(c,c.req.param('courseId'),id,input,now));return c.json({ok:true,id},201);});
  app.patch('/api/admin/lms/courses/:courseId/lessons/:id',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const input=lessonInput(await readJson(c.req));if(!input)return c.json({error:'invalid_input'},400);const result=await c.env.DB.prepare('UPDATE lessons SET title=?,content=?,sort_order=?,status=?,is_required=?,updated_at=?,video_url=?,duration_seconds=?,is_preview=? WHERE id=? AND course_id=?').bind(input.title,input.content,input.sortOrder,input.status,input.required?1:0,Date.now(),input.videoUrl,input.duration,input.preview?1:0,c.req.param('id'),c.req.param('courseId')).run();if(!result.meta.changes)return c.json({error:'not_found'},404);await auditFor(c,'lesson.update','lesson',c.req.param('id')).run();return c.json({ok:true});});
  app.delete('/api/admin/lms/courses/:courseId/lessons/:id',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const progress=await c.env.DB.prepare('SELECT 1 found FROM lesson_progress WHERE lesson_id=? LIMIT 1').bind(c.req.param('id')).first();if(progress){await c.env.DB.prepare(`UPDATE lessons SET archived=1,status='draft',updated_at=? WHERE id=? AND course_id=?`).bind(Date.now(),c.req.param('id'),c.req.param('courseId')).run();await auditFor(c,'lesson.archive','lesson',c.req.param('id')).run();return c.json({ok:true,archived:true});}const result=await c.env.DB.prepare('DELETE FROM lessons WHERE id=? AND course_id=?').bind(c.req.param('id'),c.req.param('courseId')).run();if(!result.meta.changes)return c.json({error:'not_found'},404);await auditFor(c,'lesson.delete','lesson',c.req.param('id')).run();return c.json({ok:true});});
  app.post('/api/admin/lms/courses/:courseId/enrollments',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const data=await readJson(c.req),userId=String(data.userId||'');if(!/^[a-f0-9]{32}$/.test(userId))return c.json({error:'invalid_user'},400);const [user,course]=await Promise.all([c.env.DB.prepare(`SELECT id FROM users WHERE id=? AND status='active'`).bind(userId).first(),c.env.DB.prepare(`SELECT id FROM courses WHERE id=?`).bind(c.req.param('courseId')).first()]);if(!user||!course)return c.json({error:'not_found'},404);const result=await grantEnrollment(c.env.DB,userId,c.req.param('courseId'),'admin',null,c.get('adminActor').username,null);await auditFor(c,'enrollment.grant','enrollment',result.id,{courseId:c.req.param('courseId'),userId}).run();return c.json({ok:true,id:result.id},result.created?201:200);});
  app.patch('/api/admin/lms/enrollments/:id/status',async c=>{const denied=requireEnabledModule(c,'lms');if(denied)return denied;const data=await readJson(c.req),status=String(data.status||'');if(!['active','cancelled'].includes(status))return c.json({error:'invalid_status'},400);const result=await setEnrollmentStatus(c.env.DB,c.req.param('id'),status as 'active'|'cancelled',c.get('adminActor').username,String(data.reason||''));if(result.status===200)await auditFor(c,'enrollment.status','enrollment',c.req.param('id'),{status}).run();return c.json(result.body,result.status as 200|400|404);});
}


export function registerLmsAdminCmsPages(app: Hono<AppEnv>) {
  app.use('/admin/lms/video-settings',bodyLimit({maxSize:16384}));
  app.get('/admin/lms/video-settings',async c=>{
    const denied=await requireModulePage(c,'lms');if(denied)return denied;
    const manageDenied=await requirePagePermission(c,'lms.manage');if(manageDenied)return manageDenied;
    if(!lmsVideoProviders.includes('cloudflare-stream'))return c.notFound();
    const settings=await readCloudflareStreamSigningKey(c.env.DB,c.env.DATA_ENCRYPTION_KEY);
    const status=c.req.query('saved')?'saved':c.req.query('cleared')?'cleared':c.req.query('error')==='invalid'?'invalid':'';
    return c.html(withAdminLocale(c.get('adminLocale'), () => cloudflareStreamSettingsPage(settings,status)));
  });
  app.post('/admin/lms/video-settings',async c=>{
    const denied=requireEnabledModule(c,'lms');if(denied)return denied;
    if(!isSameOrigin(c))return c.text('요청 출처를 확인할 수 없습니다.',403);
    if(!lmsVideoProviders.includes('cloudflare-stream'))return c.notFound();
    const data=await c.req.parseBody();
    if(data.action==='clear'){
      await c.env.DB.prepare('DELETE FROM site_settings WHERE setting_key=?').bind(CLOUDFLARE_STREAM_SETTING_KEY).run();
      await auditFor(c,'lms.video-signing-key.clear','settings','cloudflare-stream').run();
      return c.redirect('/admin/lms/video-settings?cleared=1',303);
    }
    const existing=await readCloudflareStreamSigningKey(c.env.DB,c.env.DATA_ENCRYPTION_KEY);
    const submittedKeyId=typeof data.keyId==='string'?data.keyId.trim():'';
    const keyId=submittedKeyId||existing?.keyId||'';
    const submittedJwk=typeof data.jwk==='string'?data.jwk.trim():'';
    const jwk=submittedJwk||existing?.jwk||'';
    if(!keyId||!jwk||jwk.length>12000||(existing&&keyId!==existing.keyId&&!submittedJwk)||!await validateCloudflareStreamSigningKey(keyId,jwk)){
      return c.redirect('/admin/lms/video-settings?error=invalid',303);
    }
    const encrypted=await encryptJson({keyId,jwk},c.env.DATA_ENCRYPTION_KEY);
    await c.env.DB.prepare('INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,?) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at').bind(CLOUDFLARE_STREAM_SETTING_KEY,encrypted,Date.now()).run();
    await auditFor(c,'lms.video-signing-key.update','settings','cloudflare-stream').run();
    return c.redirect('/admin/lms/video-settings?saved=1',303);
  });
  app.get('/admin/lms/enrollments', async c => {
    const denied = await requireModulePage(c, 'lms');
    if (denied) return denied;
    const url = new URL(c.req.url);
    if (url.searchParams.get('drawer') === 'add') return c.redirect('/admin/lms/access', 302);
    return c.redirect('/admin/lms/learning' + url.search, 302);
  });
  app.get('/admin/lms/enrollments/new', async c => {
    const denied = await requireModulePage(c, 'lms');
    if (denied) return denied;
    return c.redirect('/admin/lms/access', 302);
  });
}



function courseExtraInput(data:Record<string,unknown>){const subject=optionalTextValue(data.subject,100),level=optionalTextValue(data.level,100),instructor=optionalTextValue(data.instructor,200),priceLabel=optionalTextValue(data.price_label,150),durationDays=data.duration_days===undefined||data.duration_days===null||data.duration_days===''?null:integerValue(data.duration_days,1,3650);if(subject===null||level===null||instructor===null||priceLabel===null||(durationDays===null&&data.duration_days!==undefined&&data.duration_days!==null&&data.duration_days!==''))return null;return{subject,level,instructor,priceLabel,durationDays};}
function periodEditor(item:{id:string;starts_at:number|null;expires_at:number|null}){return html`<details><summary>기간 설정·연장</summary><form data-enrollment-period data-id="${item.id}"><label>시작<input name="starts_at" type="datetime-local" data-time-value="${item.starts_at?new Date(item.starts_at).toISOString():''}"/></label><label>종료<input name="expires_at" type="datetime-local" data-time-value="${item.expires_at?new Date(item.expires_at).toISOString():''}"/></label><small>브라우저 현지 시간 기준. 종료를 비우면 기간 제한 없음.</small><input name="reason" required minlength="2" maxlength="500" placeholder="변경 사유"/><button class="button ghost small">기간 저장</button><div data-form-message></div></form></details>`;}
