import { readBatch } from '../../admin/read-batch.ts';
import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { Hono } from 'hono';

import { hasPermission } from '../../admin/permissions.ts';
import { requireModulePage } from '../../admin/access.ts';
import { adminLayout, adminListFilters, adminListHeading, adminSearchField, formatDate, pagination } from '../../admin/ui.ts';
import type { AppEnv } from '../../types.ts';

const PAGE_SIZE=30;
const states={not_started:'시작 전',active:'학습 중',stalled:'학습 정체',expiring:'기간 임박',completed:'수료',expired:'기간 종료',scheduled:'시작 예정',cancelled:'취소'} as const;
type State=keyof typeof states;
const groups = {
  attention: { label: '확인 필요 (학습 정체·기간 임박)', states: ['stalled', 'expiring'] },
  finished: { label: '수료·종료 (취소 포함)', states: ['completed', 'expired', 'cancelled'] },
} as const satisfies Record<string, { label: string; states: readonly State[] }>;
type StateFilter = State | keyof typeof groups | '';
type ReportRow={id:string;user_id:string;name:string;email:string;course_id:string;course_title:string;status:string;enrolled_at:number;starts_at:number|null;expires_at:number|null;last_activity:number|null;required_count:number;completed_count:number;state:State};

// Apply pagination before joining lessons and attempts. State filters still see
// every matching enrollment, including when a CSV spans multiple pages.
const roster = `SELECT e.id,e.course_id,e.enrolled_at,u.name,u.email,c.title course_title
  FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id`;
const statusCte = (candidates = 'SELECT * FROM enrollments') => `WITH params(now) AS (VALUES(?)),
candidates AS (${candidates}),
activity AS (
  SELECT enrollment_id,MAX(activity_at) last_activity FROM (
    SELECT enrollment_id,MAX(updated_at) activity_at FROM lesson_progress WHERE enrollment_id IN (SELECT id FROM candidates) GROUP BY enrollment_id
    UNION ALL
    SELECT enrollment_id,MAX(created_at) activity_at FROM lesson_assessment_attempts WHERE enrollment_id IN (SELECT id FROM candidates) GROUP BY enrollment_id
  ) GROUP BY enrollment_id
),
base AS (
  SELECT e.id,u.id user_id,u.name,u.email,c.id course_id,c.title course_title,e.status,e.enrolled_at,e.starts_at,e.expires_at,activity.last_activity,
    CASE
      WHEN e.status='cancelled' THEN 'cancelled'
      WHEN NOT EXISTS(SELECT 1 FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND (g.starts_at IS NULL OR g.starts_at<=params.now) AND (g.expires_at IS NULL OR g.expires_at>params.now)) THEN CASE WHEN EXISTS(SELECT 1 FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND g.starts_at>params.now) THEN 'scheduled' ELSE 'expired' END
      WHEN e.status='completed' THEN 'completed'
      WHEN e.starts_at IS NOT NULL AND e.starts_at>params.now THEN 'scheduled'
      WHEN e.expires_at IS NOT NULL AND e.expires_at<=params.now THEN 'expired'
      WHEN e.expires_at IS NOT NULL AND e.expires_at<=params.now+604800000 THEN 'expiring'
      WHEN activity.last_activity IS NOT NULL AND activity.last_activity<=params.now-1209600000 THEN 'stalled'
      WHEN activity.last_activity IS NULL AND e.enrolled_at<=params.now-1209600000 THEN 'stalled'
      WHEN activity.last_activity IS NULL THEN 'not_started'
      ELSE 'active'
    END state
  FROM candidates e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id
  CROSS JOIN params
  LEFT JOIN activity ON activity.enrollment_id=e.id
)
`;

function reportQuery(active:LearningFilters, now:number, limit:number, offset:number) {
  const filter=where(active);
  const page=`${filter.sql} ORDER BY enrolled_at DESC,id LIMIT ? OFFSET ?`;
  const params=[...filter.values,limit,offset];
  const source=active.state ? statusCte() : statusCte(
    `SELECT * FROM enrollments WHERE id IN (SELECT id FROM (${roster}) ${page})`);
  const sql=`${source},
selected AS (SELECT * FROM base ${active.state ? page : ''}),
lesson_counts AS (
  SELECT e.id enrollment_id,
    COUNT(DISTINCT CASE WHEN l.is_required=1 THEN l.id END) required_count,
    COUNT(DISTINCT CASE WHEN l.is_required=1 AND lp.completed_at IS NOT NULL THEN l.id END) completed_count
  FROM selected e
  LEFT JOIN lessons l ON l.course_id=e.course_id AND l.status='published' AND l.archived=0
  LEFT JOIN lesson_progress lp ON lp.enrollment_id=e.id AND lp.lesson_id=l.id
  GROUP BY e.id
),
quiz_counts AS (
  SELECT e.id enrollment_id,
    COUNT(DISTINCT CASE WHEN a.status='published' AND a.required_to_pass=1 THEN a.id END) quiz_required,
    COUNT(DISTINCT CASE WHEN a.status='published' AND a.required_to_pass=1 AND at.passed=1 THEN a.id END) quiz_passed
  FROM selected e
  LEFT JOIN lessons l ON l.course_id=e.course_id AND l.status='published' AND l.archived=0
  LEFT JOIN lesson_assessments a ON a.lesson_id=l.id
  LEFT JOIN lesson_assessment_attempts at ON at.assessment_id=a.id AND at.enrollment_id=e.id
  GROUP BY e.id
),
report AS (
  SELECT s.*,lc.required_count+qc.quiz_required required_count,lc.completed_count+qc.quiz_passed completed_count
  FROM selected s JOIN lesson_counts lc ON lc.enrollment_id=s.id
  JOIN quiz_counts qc ON qc.enrollment_id=s.id
)
SELECT * FROM report ORDER BY enrolled_at DESC,id`;
  return {sql,values:[now,...params]};
}

function filters(url:URL){
  const q=(url.searchParams.get('q')??'').trim().slice(0,100);
  const course=(url.searchParams.get('course')??'').trim().slice(0,64);
  const rawState=url.searchParams.get('state')??'';
  const state: StateFilter = Object.hasOwn(states, rawState) || Object.hasOwn(groups, rawState) ? rawState as StateFilter : '';
  const page=Math.max(1,Math.min(10000,Number.parseInt(url.searchParams.get('page')??'1',10)||1));
  return {q,course,state,page};
}

type LearningFilters = ReturnType<typeof filters>;

function where(filters: LearningFilters){
  const clauses:string[]=[];const values:unknown[]=[];
  if(filters.course){clauses.push('course_id=?');values.push(filters.course);}
  if(filters.q){clauses.push('(name LIKE ? OR email LIKE ? OR course_title LIKE ?)');const query=`%${filters.q}%`;values.push(query,query,query);}
  if (filters.state === 'attention' || filters.state === 'finished') {
    const groupStates = groups[filters.state].states;
    clauses.push(`state IN (${groupStates.map(() => '?').join(',')})`);
    values.push(...groupStates);
  } else if (filters.state) {
    clauses.push('state=?');
    values.push(filters.state);
  }
  return {sql:clauses.length?`WHERE ${clauses.join(' AND ')}`:'',values};
}

function reportPage(rows:ReportRow[],courses:Array<{id:string;title:string}>,total:number,canManage:boolean,filters:LearningFilters){
  const params=new URLSearchParams();if(filters.q)params.set('q',filters.q);if(filters.course)params.set('course',filters.course);if(filters.state)params.set('state',filters.state);
  const query=params.toString();
  return adminLayout(tAdmin('수강생 관리'),html`<div class="lms-learning-report">
    ${adminListHeading(tAdmin('수강생 관리'),tAdmin('회원별 권한 상태와 수강 기간, 진도를 확인합니다.'),total,html`${canManage ? html`<a class="button" href="/admin/lms/access">수강 권한 관리</a>` : ''}<a class="button ghost" href=${`/admin/lms/learning.csv${query?'?'+query:''}`}>CSV 다운로드</a>`)}
    <section class="panel admin-list-panel lms-report-table-panel">
      ${adminListFilters('/admin/lms/learning', adminSearchField('learning-search', filters.q, tAdmin('이름, 이메일 또는 강의명'), tAdmin('수강생 검색')), html`
        <select name="course" aria-label="강의"><option value="">전체 강의</option>${courses.map(course=>html`<option value=${course.id}${filters.course===course.id?html` selected`: ''}>${course.title}</option>`)}</select>
        <select name="state" aria-label="수강 상태"><option value="">전체 상태</option>${[...Object.entries(groups).map(([key, group]) => [key, group.label]), ...Object.entries(states)].map(([key,label])=>html`<option value=${key}${filters.state===key?html` selected`: ''}>${tAdmin(label)}</option>`)}</select>
      `, query ? '/admin/lms/learning' : '')}
      ${rows.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">회원</th><th class="admin-title-cell">강의</th><th>상태</th><th>진도</th><th>최근 활동</th><th>수강 기간</th>${canManage ? html`<th>관리</th>` : ''}</tr></thead><tbody>${rows.map(row=>html`<tr><td data-label="회원" class="admin-title-cell"><div class="table-title"><strong>${row.name}</strong><small>${row.email}</small></div></td><td data-label="강의" class="admin-title-cell"><a class="table-title" href=${`/admin/lms/courses/${row.course_id}`}><strong>${row.course_title}</strong></a></td><td data-label="상태"><span class=${`publish-state ${row.state==='active'||row.state==='completed'?'on':'off'}`}>${states[row.state]}</span></td><td data-label="진도">${row.completed_count} / ${row.required_count}</td><td data-label="최근 활동">${row.last_activity?formatDate(row.last_activity):tAdmin('기록 없음')}</td><td data-label="수강 기간"><span>${row.starts_at?formatDate(row.starts_at):tAdmin('즉시 시작')}</span><small>${row.expires_at?`종료 ${formatDate(row.expires_at)}`:tAdmin('기간 제한 없음')}</small></td>${canManage ? html`<td data-label="관리"><a class="table-action" href="${'/admin/lms/access?userId='+encodeURIComponent(row.user_id)}">권한 관리</a></td>` : ''}</tr>`)}</tbody></table></div>`:(filters.q||filters.course||filters.state)?html`<div class="empty admin-empty"><strong>조건에 맞는 수강 기록이 없습니다.</strong><p>검색어와 필터를 바꾸어 다시 확인해 보세요.</p></div>`:html`<div class="empty admin-empty"><strong>아직 수강 기록이 없습니다.</strong><p>강의를 구매하거나 수강 권한을 받은 회원이 여기에 표시됩니다.</p></div>`}${pagination('/admin/lms/learning',{page:filters.page,total,pageSize:PAGE_SIZE,...Object.fromEntries(params.entries())})}</section>
  </div>`,'/admin/lms/learning');
}

export function registerLmsLearningAdminPages(app:Hono<AppEnv>){
  app.get('/admin/lms/learning',async c=>{
    const denied=await requireModulePage(c,'lms');if(denied)return denied;
    const active=filters(new URL(c.req.url)),selectedFilter=where(active),now=Date.now();
    const query=reportQuery(active,now,PAGE_SIZE,(active.page-1)*PAGE_SIZE);
    const count=active.state
      ? c.env.DB.prepare(`${statusCte()} SELECT COUNT(*) total FROM base ${selectedFilter.sql}`).bind(now,...selectedFilter.values)
      : c.env.DB.prepare(`SELECT COUNT(*) total FROM (${roster}) ${selectedFilter.sql}`).bind(...selectedFilter.values);
    const [courses,totals,rows]=await readBatch<[{id:string;title:string},{total:number},ReportRow]>(c,[
      c.env.DB.prepare('SELECT id,title FROM courses ORDER BY title,id'), count,
      c.env.DB.prepare(query.sql).bind(...query.values),
    ]);
    const totalRow=totals.results[0];
    return c.html(withAdminLocale(c.get('adminLocale'), () => reportPage(rows.results,courses.results,Number(totalRow?.total||0),hasPermission(c.get('adminActor').role, 'enrollments.manage'),active)));
  });
  app.get('/admin/lms/learning.csv',async c=>{
    const denied=await requireModulePage(c,'lms');if(denied)return denied;
    const query=reportQuery(filters(new URL(c.req.url)),Date.now(),5000,0);
    const result=await c.env.DB.prepare(query.sql).bind(...query.values).all<ReportRow>();
    const quote=(value:unknown)=>`"${String(value??'').replaceAll('"','""')}"`;
    const lines=[['회원','이메일','강의','상태','완료 항목','필수 항목','최근 활동','수강 시작','수강 종료'].map(quote).join(',')];
    for(const row of result.results)lines.push([row.name,row.email,row.course_title,states[row.state],row.completed_count,row.required_count,row.last_activity?new Date(row.last_activity).toISOString():'',row.starts_at?new Date(row.starts_at).toISOString():'',row.expires_at?new Date(row.expires_at).toISOString():'' ].map(quote).join(','));
    return c.text('\uFEFF'+lines.join('\r\n'),200,{'Content-Type':'text/csv; charset=utf-8','Content-Disposition':'attachment; filename="lms-learning.csv"','Cache-Control':'no-store'});
  });
}
