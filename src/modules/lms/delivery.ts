import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { decryptJson, readUserSession, requireUser, isSameOrigin } from '../../security.ts';
import { richTextPlainText, sanitizeRichText } from '../posts/rich-text.ts';
import { cloudflareStreamSignedEmbed, videoEmbed, videoProviderFor, type CloudflareStreamSigningKey, type VideoProvider } from '../../cms/video.ts';
import { canLearn, enrollmentState, type EnrollmentPeriod } from './access.ts';
import { updateLessonProgress, grantEnrollment } from './service.ts';
import { readLearningAccess, enrollmentAccessSql } from './grants.ts';
import { studentAssessment, submitAssessmentAttempt } from './assessment.ts';
import type { AppEnv } from '../../types.ts';
import { siteConfig } from '../../site-config.ts';

const lmsVideoProviders:readonly VideoProvider[]=(siteConfig as typeof siteConfig & {lmsVideoProviders?:readonly VideoProvider[]}).lmsVideoProviders??['youtube','vimeo'];
const courseDescriptionText = (value: string) => /<\/?[a-z][^>]*>/i.test(value) ? richTextPlainText(value) : value;
// The public price comes from the current sale: free, the course's own product on sale, or a pass on sale.
const coursePriceSql = `(SELECT p.price FROM course_products cp JOIN products p ON p.id=cp.product_id AND p.status='active'
    LEFT JOIN product_vod_details v ON v.product_id=p.id WHERE cp.course_id=c.id AND COALESCE(v.is_pass,0)=0 LIMIT 1) sale_price,
  EXISTS(SELECT 1 FROM course_products cp JOIN products p ON p.id=cp.product_id AND p.status='active'
    JOIN product_vod_details v ON v.product_id=p.id AND v.is_pass=1 WHERE cp.course_id=c.id) pass_sale`;
type CoursePrice = { access_type: string; price_label: string; sale_price: number | null; pass_sale: number };
const withCoursePrice = <T extends CoursePrice>({ pass_sale, ...row }: T) => ({ ...row,
  price_label: row.access_type === 'free' ? '무료' : row.sale_price != null ? row.sale_price.toLocaleString('ko-KR') + '원' : pass_sale ? '수강권으로 수강' : row.price_label });
const CLOUDFLARE_STREAM_SETTING_KEY='lms_cloudflare_stream_signing';

export function registerLearningDelivery(app: Hono<AppEnv>) {
  const root='/api/cms/v1';
  app.get(`${root}/samples`,async c=>{
    if(!c.get('enabledModuleIds')?.has('lms'))return c.json({error:'module_disabled'},404);
    c.header('Cache-Control','no-store');
    const rows=await c.env.DB.prepare(`SELECT l.id,l.title,l.duration_seconds,c.slug course_slug,c.title course_title,c.subject,c.instructor FROM lessons l JOIN courses c ON c.id=l.course_id WHERE c.status='published' AND l.status='published' AND l.archived=0 AND l.is_preview=1 ORDER BY c.created_at DESC,c.id,l.sort_order,l.id LIMIT 100`).all();
    return c.json({data:rows.results,meta:{apiVersion:'v1'}});
  });
  app.use(`${root}/courses*`, async (c,next) => {
    if (!c.get('enabledModuleIds')?.has('lms')) return c.json({error:'module_disabled'},404);
    c.header('Cache-Control','private, no-store'); c.header('Vary','Cookie');
    await next();
  });
  app.use(`${root}/me/*`, async (c,next) => {
    if (!c.get('enabledModuleIds')?.has('lms')) return c.json({error:'module_disabled'},404);
    c.header('Cache-Control','private, no-store'); c.header('Vary','Cookie');
    return requireUser(c,next);
  });
  app.post(`${root}/me/enroll/:courseId`,async c=>{
    const course=await c.env.DB.prepare("SELECT id FROM courses WHERE id=? AND status='published' AND access_type='free'").bind(c.req.param('courseId')).first<{id:string}>();
    if(!course)return c.json({error:'not_found'},404);
    const result=await grantEnrollment(c.env.DB,c.get('userActor').id,course.id,'free',null,c.get('userActor').id,null);
    return c.json({ok:true,id:result.id},result.created?201:200);
  });
  app.get(`${root}/course-categories`, async c => {
    if (!c.get('enabledModuleIds')?.has('lms')) return c.json({error:'module_disabled'},404);
    const {results} = await c.env.DB.prepare(`SELECT name,slug FROM product_categories p WHERE p.enabled=1
      AND (p.catalog_type='vod' OR (p.catalog_type IS NULL
        AND EXISTS(SELECT 1 FROM course_category_assignments a WHERE a.category_id=p.id)))
      ORDER BY p.sort_order,p.name,p.id`).all<{name:string;slug:string}>();
    return c.json({data:results,meta:{apiVersion:'v1'}});
  });
  app.get(`${root}/courses`, async c => {
    const page=Math.max(1,Math.min(10000,parseInt(c.req.query('page')||'1',10)||1));
    const pageSize=24,conditions=["c.status='published'"],values:unknown[]=[];
    // A course on sale is listed as soon as it is published; its sale product follows the course status.
    const category=c.req.query('category')?.trim() || '';
    const subject=c.req.query('subject')?.trim() || '';
    const level=c.req.query('level')?.trim() || '';
    if ((category && !/^[a-z0-9-]{1,100}$/.test(category)) || subject.length>100 || level.length>100) {
      return c.json({error:'invalid_filter'},400);
    }
    if (category) {
      const categorized = `EXISTS (SELECT 1 FROM course_category_assignments a JOIN product_categories p ON p.id=a.category_id
        WHERE a.course_id=c.id AND p.enabled=1 AND p.slug=?)`;
      const legacy = 'c.subject=? AND NOT EXISTS (SELECT 1 FROM course_category_assignments a WHERE a.course_id=c.id)';
      conditions.push(subject ? `(${categorized} OR (${legacy}))` : categorized);
      values.push(category);
      if (subject) values.push(subject);
    } else if (subject) {
      conditions.push('c.subject=?');
      values.push(subject);
    }
    if (level) {
      conditions.push('c.level=?');
      values.push(level);
    }
    const q=c.req.query('q')?.trim();
    if(q) {if(q.length>100)return c.json({error:'invalid_search'},400);conditions.push('c.title LIKE ?');values.push(`%${q}%`);}
    const where=conditions.join(' AND ');
    const [rows,count]=await Promise.all([
      c.env.DB.prepare(`SELECT c.id,c.slug,c.title,c.description,c.image_key,c.access_type,c.subject,c.level,c.instructor,c.duration_days,c.price_label,${coursePriceSql},(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='published' AND l.archived=0) lesson_count FROM courses c WHERE ${where} ORDER BY c.created_at DESC,c.id LIMIT ? OFFSET ?`).bind(...values,pageSize,(page-1)*pageSize).all<CoursePrice&{description:string}>(),
      c.env.DB.prepare(`SELECT COUNT(*) total FROM courses c WHERE ${where}`).bind(...values).first<{total:number}>(),
    ]);
    return c.json({data:rows.results.map(row=>({...withCoursePrice(row),description:courseDescriptionText(row.description)})),meta:{apiVersion:'v1',page,pageSize,total:count?.total||0,totalPages:Math.ceil((count?.total||0)/pageSize)}});
  });
  app.get(`${root}/courses/:slug`, async c => {
    const course=await c.env.DB.prepare(`SELECT c.id,c.slug,c.title,c.description,c.image_key,c.access_type,c.subject,c.level,c.instructor,c.duration_days,c.price_label,${coursePriceSql} FROM courses c WHERE c.slug=? AND c.status='published'`).bind(c.req.param('slug')).first<CoursePrice&{id:string;description:string}>();
    if(!course)return c.json({error:'not_found'},404);
    const lessons=await c.env.DB.prepare(`SELECT id,title,sort_order,is_required,is_preview,duration_seconds FROM lessons WHERE course_id=? AND status='published' AND archived=0 ORDER BY sort_order,created_at,id`).bind(course.id).all();
    return c.json({data:{...withCoursePrice(course),description:courseDescriptionText(course.description),descriptionHtml:sanitizeRichText(course.description),lessons:lessons.results},meta:{apiVersion:'v1'}});
  });
  app.get(`${root}/me/courses`,async c=>{const now=Date.now();
    const rows=await c.env.DB.prepare(`SELECT c.id,c.slug,c.title,c.subject,c.level,c.image_key,e.status,e.starts_at,e.expires_at,e.enrolled_at,${enrollmentAccessSql} has_access,(SELECT min(g.starts_at) FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND g.starts_at>?) next_start,
      (SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='published' AND l.archived=0 AND l.is_required=1)+(SELECT COUNT(*) FROM lesson_assessments a JOIN lessons l ON l.id=a.lesson_id WHERE l.course_id=c.id AND l.status='published' AND l.archived=0 AND a.status='published' AND a.required_to_pass=1) required_count,
      (SELECT COUNT(*) FROM lesson_progress p JOIN lessons l ON l.id=p.lesson_id WHERE p.enrollment_id=e.id AND p.completed_at IS NOT NULL AND l.status='published' AND l.archived=0 AND l.is_required=1)+(SELECT COUNT(DISTINCT a.id) FROM lesson_assessments a JOIN lessons l ON l.id=a.lesson_id JOIN lesson_assessment_attempts at ON at.assessment_id=a.id AND at.enrollment_id=e.id AND at.passed=1 WHERE l.course_id=c.id AND l.status='published' AND l.archived=0 AND a.status='published' AND a.required_to_pass=1) completed_count
      FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=? AND c.status IN ('published','archived') ORDER BY e.enrolled_at DESC,e.id`).bind(now,now,now,c.get('userActor').id).all<EnrollmentPeriod & Record<string,unknown>>();
    return c.json({data:rows.results.map(row=>({...row,state:enrollmentState(row)})),meta:{apiVersion:'v1'}});
  });
  app.get(`${root}/courses/:slug/lessons/:lessonId`,async c=>{
    const lesson=await c.env.DB.prepare(`SELECT l.id,l.title,l.content,l.video_url,l.duration_seconds,l.is_preview,l.course_id,c.slug course_slug,c.title course_title,c.status course_status FROM lessons l JOIN courses c ON c.id=l.course_id WHERE c.slug=? AND c.status IN ('published','archived') AND l.id=? AND l.status='published' AND l.archived=0`).bind(c.req.param('slug'),c.req.param('lessonId')).first<{id:string;title:string;content:string;video_url:string;duration_seconds:number;is_preview:number;course_id:string;course_slug:string;course_title:string;course_status:string}>();
    if(!lesson)return c.json({error:'not_found'},404);
    const actor=await readUserSession(c);
    const enrollment=actor?await readLearningAccess(c.env.DB,actor.id,lesson.course_id):null;
    // An ended course stays open only to learners who already enrolled; its previews are no longer public.
    if(lesson.course_status==='archived'&&!canLearn(enrollment))return c.json({error:'not_found'},404);
    if(!lesson.is_preview && !actor)return c.json({error:'login_required'},401);
    if(!lesson.is_preview && !canLearn(enrollment))return c.json({error:'enrollment_required',state:enrollmentState(enrollment)},403);
    const progress=enrollment&&canLearn(enrollment)?await c.env.DB.prepare('SELECT last_position,completed_at FROM lesson_progress WHERE enrollment_id=? AND lesson_id=?').bind(enrollment.id,lesson.id).first():null;
    let videoUrl=videoEmbed(lesson.video_url,lmsVideoProviders);
    if(lmsVideoProviders.includes('cloudflare-stream')&&videoProviderFor(lesson.video_url)==='cloudflare-stream'){
      const row=await c.env.DB.prepare('SELECT setting_value FROM site_settings WHERE setting_key=?').bind(CLOUDFLARE_STREAM_SETTING_KEY).first<{setting_value:string}>();
      if(!row?.setting_value)return c.json({error:'video_provider_not_configured',provider:'cloudflare-stream'},503);
      try{
        const signingKey=await decryptJson<CloudflareStreamSigningKey>(row.setting_value,c.env.DATA_ENCRYPTION_KEY);
        videoUrl=await cloudflareStreamSignedEmbed(lesson.video_url,signingKey,Date.now(),lesson.is_preview?null:enrollment?.access_expires_at??null);
      }catch{return c.json({error:'video_provider_not_configured',provider:'cloudflare-stream'},503);}
      if(!videoUrl)return c.json({error:'video_provider_not_configured',provider:'cloudflare-stream'},503);
    }
    const assessment=enrollment&&canLearn(enrollment)?await studentAssessment(c.env.DB,lesson.id,enrollment.id):null;
    return c.json({data:{id:lesson.id,courseId:lesson.course_id,title:lesson.title,courseSlug:lesson.course_slug,courseTitle:lesson.course_title,bodyHtml:sanitizeRichText(lesson.content),videoUrl,durationSeconds:lesson.duration_seconds,isPreview:!!lesson.is_preview,canSaveProgress:canLearn(enrollment),progress,assessment},meta:{apiVersion:'v1'}});
  });
  app.use(`${root}/me/progress/*`,bodyLimit({maxSize:4096}));
  app.post(`${root}/me/progress/:courseId/:lessonId`,async c=>{
    if(!isSameOrigin(c))return c.json({error:'invalid_origin'},403);
    let input:Record<string,unknown>;
    try { input=await c.req.json(); } catch { return c.json({error:'invalid_json'},400); }
    if(!input||typeof input!=='object'||Array.isArray(input)||typeof input.completed!=='boolean'||(input.lastPosition!==null&&(!Number.isInteger(input.lastPosition)||Number(input.lastPosition)<0)))return c.json({error:'invalid_input'},400);
    const result=await updateLessonProgress(c.env.DB,c.get('userActor').id,c.req.param('courseId'),c.req.param('lessonId'),input.completed,input.lastPosition as number|null);
    return c.json(result.body,result.status as 200|400|403);
  });
  app.use(`${root}/me/assessments/*`,bodyLimit({maxSize:16384}));
  app.post(`${root}/me/assessments/:assessmentId/attempts`,async c=>{
    if(!isSameOrigin(c))return c.json({error:'invalid_origin'},403);
    let input:Record<string,unknown>;
    try{
      if(c.req.header('content-type')?.includes('application/json'))input=await c.req.json();
      else{
        const form=await c.req.parseBody();
        const answers:Record<string,string[]>={};
        for(const [key,value] of Object.entries(form))if(key.startsWith('answer-'))answers[key.slice(7)]=(Array.isArray(value)?value:[value]).filter((item):item is string=>typeof item==='string');
        input={answers};
      }
    }catch{return c.json({error:'invalid_json'},400);}
    if(!input||typeof input!=='object'||Array.isArray(input)||!input.answers||typeof input.answers!=='object'||Array.isArray(input.answers))return c.json({error:'invalid_input'},400);
    const result=await submitAssessmentAttempt(c.env.DB,c.get('userActor').id,c.req.param('assessmentId'),input.answers);
    return c.json(result.body,result.status as 201|400|403|409);
  });
}
