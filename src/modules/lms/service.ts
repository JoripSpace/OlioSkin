import { randomHex } from '../../security.ts';
import { periodInput } from './access.ts';
import { enrollmentAccessSql } from './grants.ts';

export async function grantEnrollment(
  db:D1Database,userId:string,courseId:string,sourceType:'free'|'admin'|'order',
  sourceId:string|null,actorId:string|null,sourceEventId:string|null,durationDays?:number|null,
  fixedPeriod?:{startsAt:number|null;expiresAt:number|null},
) {
  const now=Date.now(),source=sourceId??`${userId}:${courseId}`;
  const prior=await db.prepare('SELECT id FROM course_access_grants WHERE user_id=? AND course_id=? AND source_type=? AND source_id=?').bind(userId,courseId,sourceType,source).first<{id:string}>();
  const existing=await db.prepare('SELECT id,status FROM enrollments WHERE user_id=? AND course_id=?').bind(userId,courseId).first<{id:string;status:string}>();
  if(prior)return {id:existing!.id,created:false};
  const course=await db.prepare('SELECT duration_days FROM courses WHERE id=?').bind(courseId).first<{duration_days:number|null}>();
  if(!course)throw new Error('course_not_found');
  const duration=durationDays===undefined?course.duration_days:durationDays;
  const starts=fixedPeriod?fixedPeriod.startsAt:now,expires=fixedPeriod?fixedPeriod.expiresAt:duration?now+duration*86400000:null;
  if(!periodInput(starts,expires))throw new Error('invalid_period');
  const id=existing?.id??randomHex(16),grantId=randomHex(16);
  const orderGuard=sourceType==='order'?`AND EXISTS(SELECT 1 FROM order_items i JOIN orders o ON o.id=i.order_id JOIN payments p ON p.order_id=o.id WHERE i.id=? AND o.user_id=? AND p.status='paid' AND o.workflow_status NOT IN ('refunded','cancelled','failed'))`:'';
  const grants=await db.batch([
    db.prepare(`INSERT INTO enrollments(id,user_id,course_id,status,enrolled_at,source_type,source_id,updated_at,starts_at,expires_at) VALUES(?,?,?,'active',?,?,?,?,?,?) ON CONFLICT(user_id,course_id) DO NOTHING`).bind(id,userId,courseId,now,sourceType,source,now,starts,expires),
    db.prepare(`INSERT INTO course_access_grants(id,user_id,course_id,enrollment_id,source_type,source_id,starts_at,expires_at,status,created_at,updated_at)
      SELECT ?,?,?,e.id,?,?,?,?,'active',?,? FROM enrollments e WHERE e.user_id=? AND e.course_id=? ${orderGuard} ON CONFLICT(user_id,course_id,source_type,source_id) DO NOTHING`).bind(grantId,userId,courseId,sourceType,source,starts,expires,now,now,userId,courseId,...(sourceType==='order'?[source,userId]:[])),
    db.prepare(`INSERT INTO enrollment_history(id,enrollment_id,previous_status,next_status,source_type,source_id,source_event_id,actor_id,created_at)
      SELECT ?,g.enrollment_id,?,'active',?,?,?,?,? FROM course_access_grants g WHERE g.id=?`).bind(randomHex(16),existing?.status??null,sourceType,source,sourceEventId,actorId,now,grantId),
  ]);
  const enrollment=await db.prepare('SELECT id FROM enrollments WHERE user_id=? AND course_id=?').bind(userId,courseId).first<{id:string}>();
  return {id:enrollment!.id,created:!!grants[1].meta.changes};
}

export async function setEnrollmentStatus(db:D1Database,enrollmentId:string,status:'active'|'cancelled',actorId:string,reason:string) {
  const row=await db.prepare(`SELECT status FROM enrollments WHERE id=?`).bind(enrollmentId).first<{status:string}>();
  if(!row)return {status:404,body:{error:'not_found'}};
  if(row.status===status)return {status:200,body:{ok:true,unchanged:true}};
  if(reason.trim().length<2||reason.length>500)return {status:400,body:{error:'invalid_reason'}};
  const now=Date.now();
  await db.batch([
    db.prepare(`UPDATE course_access_grants SET status=?,updated_at=? WHERE enrollment_id=?`).bind(status==='active'?'active':'revoked',now,enrollmentId),
    db.prepare(`INSERT INTO enrollment_history(id,enrollment_id,previous_status,next_status,source_type,actor_id,reason,created_at) VALUES(?,?,?,?, 'admin',?,?,?)`).bind(randomHex(16),enrollmentId,row.status,status,actorId,reason.trim(),now),
  ]);
  return {status:200,body:{ok:true}};
}

export async function updateLessonProgress(db:D1Database,userId:string,courseId:string,lessonId:string,completed:boolean,lastPosition:number|null) {
  const now=Date.now();
  const row=await db.prepare(`SELECT e.id enrollment_id,e.status,l.id lesson_id,l.duration_seconds FROM enrollments e JOIN lessons l ON l.course_id=e.course_id JOIN courses c ON c.id=l.course_id WHERE e.user_id=? AND e.course_id=? AND e.status IN ('active','completed') AND ${enrollmentAccessSql} AND c.status='published' AND l.id=? AND l.status='published' AND l.archived=0`).bind(userId,courseId,now,now,lessonId).first<{enrollment_id:string;lesson_id:string;status:string;duration_seconds:number}>();
  if(!row)return {status:403,body:{error:'lesson_access_denied'}};
  if(lastPosition!==null&&(!Number.isInteger(lastPosition)||lastPosition<0||lastPosition>(row.duration_seconds||86400)))return {status:400,body:{error:'invalid_position'}};
  await db.prepare(`INSERT INTO lesson_progress(enrollment_id,lesson_id,completed_at,started_at,updated_at,last_position) VALUES(?,?,?, ?,?,?) ON CONFLICT(enrollment_id,lesson_id) DO UPDATE SET completed_at=COALESCE(lesson_progress.completed_at,excluded.completed_at),started_at=COALESCE(lesson_progress.started_at,excluded.started_at),updated_at=excluded.updated_at,last_position=COALESCE(excluded.last_position,lesson_progress.last_position)`).bind(row.enrollment_id,lessonId,completed?now:null,now,now,lastPosition).run();
  const completion=await refreshEnrollmentCompletion(db,row.enrollment_id,lessonId);
  return {status:200,body:{ok:true,...completion}};
}

export async function refreshEnrollmentCompletion(db:D1Database,enrollmentId:string,sourceId:string){
  const enrollment=await db.prepare('SELECT id,course_id,status FROM enrollments WHERE id=?').bind(enrollmentId).first<{id:string;course_id:string;status:string}>();
  if(!enrollment)return {completed:false,progress:0};
  const [lessons,assessments]=await Promise.all([
    db.prepare(`SELECT COUNT(*) required_count,SUM(CASE WHEN lp.completed_at IS NOT NULL THEN 1 ELSE 0 END) completed_count FROM lessons l LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.enrollment_id=? WHERE l.course_id=? AND l.status='published' AND l.archived=0 AND l.is_required=1`).bind(enrollmentId,enrollment.course_id).first<{required_count:number;completed_count:number|null}>(),
    db.prepare(`SELECT COUNT(*) required_count,SUM(CASE WHEN EXISTS(SELECT 1 FROM lesson_assessment_attempts a WHERE a.assessment_id=la.id AND a.enrollment_id=? AND a.passed=1) THEN 1 ELSE 0 END) passed_count FROM lesson_assessments la JOIN lessons l ON l.id=la.lesson_id WHERE l.course_id=? AND l.status='published' AND l.archived=0 AND la.status='published' AND la.required_to_pass=1`).bind(enrollmentId,enrollment.course_id).first<{required_count:number;passed_count:number|null}>(),
  ]);
  const requiredLessons=Number(lessons?.required_count||0),completedLessons=Number(lessons?.completed_count||0);
  const requiredAssessments=Number(assessments?.required_count||0),passedAssessments=Number(assessments?.passed_count||0);
  const required=requiredLessons+requiredAssessments,done=completedLessons+passedAssessments;
  const complete=required>0&&done===required;
  if(complete&&enrollment.status==='active'){
    const now=Date.now();
    await db.batch([
      db.prepare(`INSERT INTO enrollment_history(id,enrollment_id,previous_status,next_status,source_type,source_id,created_at) SELECT ?,id,'active','completed','progress',?,? FROM enrollments WHERE id=? AND status='active'`).bind(randomHex(16),sourceId,now,enrollmentId),
      db.prepare(`UPDATE enrollments SET status='completed',completed_at=?,updated_at=? WHERE id=? AND status='active'`).bind(now,now,enrollmentId),
    ]);
  }
  return {completed:complete,progress:required?Math.round(done/required*100):0,requiredCount:required,completedCount:done};
}


export async function setEnrollmentPeriod(db:D1Database,id:string,starts:unknown,expires:unknown,actorId:string,reason:string) {
  const period=periodInput(starts,expires);
  if(!period||reason.trim().length<2||reason.length>500)return {status:400,body:{error:'invalid_period'}};
  const row=await db.prepare('SELECT id FROM enrollments WHERE id=?').bind(id).first();
  if(!row)return {status:404,body:{error:'not_found'}};
  const now=Date.now();
  await db.batch([
    db.prepare("UPDATE course_access_grants SET starts_at=?,expires_at=?,updated_at=? WHERE enrollment_id=? AND status='active'").bind(period.startsAt,period.expiresAt,now,id),
    db.prepare('INSERT INTO enrollment_period_history(id,enrollment_id,starts_at,expires_at,actor_id,reason,created_at) VALUES(?,?,?,?,?,?,?)').bind(randomHex(16),id,period.startsAt,period.expiresAt,actorId,reason.trim(),now),
  ]);
  return {status:200,body:{ok:true}};
}

export async function grantCourseEnrollmentsForOrder(db:D1Database,orderId:string,eventId:string) {
  const rows=await db.prepare(`SELECT DISTINCT o.user_id,s.course_id,i.id order_item_id,s.duration_days,s.starts_at,s.expires_at,
    COALESCE(p.paid_at,o.updated_at) paid_at
    FROM orders o JOIN order_items i ON i.order_id=o.id JOIN order_item_course_snapshots s ON s.order_item_id=i.id
    JOIN payments p ON p.order_id=o.id WHERE o.id=? AND o.user_id IS NOT NULL AND p.status='paid' AND o.workflow_status NOT IN ('refunded','cancelled','failed')`).bind(orderId).all<{user_id:string;course_id:string;order_item_id:string;duration_days:number|null;starts_at:number|null;expires_at:number|null;paid_at:number}>();
  for(const row of rows.results){
    const startsAt=row.starts_at??row.paid_at;
    const expiresAt=row.expires_at??(row.duration_days?startsAt+row.duration_days*86400000:null);
    await grantEnrollment(db,row.user_id,row.course_id,'order',row.order_item_id,null,`${eventId}:${row.order_item_id}:${row.course_id}`,row.duration_days,{startsAt,expiresAt});
  }
}
