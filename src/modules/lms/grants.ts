import { randomHex } from '../../security.ts';
import { periodInput, type EnrollmentPeriod } from './access.ts';

// Both time placeholders use the caller's single captured clock value.
export const enrollmentAccessSql = `EXISTS(SELECT 1 FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND (g.starts_at IS NULL OR g.starts_at<=?) AND (g.expires_at IS NULL OR g.expires_at>?))`;

export async function readLearningAccess(db:D1Database,userId:string,courseId:string,now=Date.now()) {
  const row=await db.prepare(`SELECT e.id,e.status,e.starts_at,e.expires_at,
    ${enrollmentAccessSql} has_access,(SELECT CASE WHEN count(*)=count(g.expires_at) THEN max(g.expires_at) ELSE NULL END FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND (g.starts_at IS NULL OR g.starts_at<=?) AND (g.expires_at IS NULL OR g.expires_at>?)) access_expires_at,
    (SELECT MIN(g.starts_at) FROM course_access_grants g WHERE g.enrollment_id=e.id AND g.status='active' AND g.starts_at>?) next_start
    FROM enrollments e WHERE e.user_id=? AND e.course_id=?`).bind(now,now,now,now,now,userId,courseId).first<EnrollmentPeriod & {id:string;has_access:number;next_start:number|null;access_expires_at:number|null}>();
  return row;
}

export async function changeGrant(db:D1Database,id:string,actorId:string,reason:string,starts:unknown,expires:unknown,status?:'active'|'revoked') {
  const statusOnly=starts===undefined&&expires===undefined;
  const period=statusOnly?null:periodInput(starts,expires);
  if(!statusOnly&&!period||reason.trim().length<2||reason.length>500)return {status:400,body:{error:'invalid_period',message:'시작·종료일과 변경 사유를 확인해 주세요.'}};
  const row=await db.prepare('SELECT id,starts_at,expires_at,status FROM course_access_grants WHERE id=?').bind(id).first<{id:string;starts_at:number|null;expires_at:number|null;status:'active'|'revoked'}>();
  if(!row)return {status:404,body:{error:'not_found'}};
  const now=Date.now();
  status ??= row.status;
  const nextPeriod=period??{startsAt:row.starts_at,expiresAt:row.expires_at};
  const results=await db.batch([
    db.prepare('UPDATE course_access_grants SET starts_at=?,expires_at=?,status=?,updated_at=? WHERE id=? AND status=? AND starts_at IS ? AND expires_at IS ?')
      .bind(nextPeriod.startsAt,nextPeriod.expiresAt,status,now,id,row.status,row.starts_at,row.expires_at),
    db.prepare('INSERT INTO course_access_history(id,grant_id,actor_id,reason,previous_json,next_json,created_at) SELECT ?,?,?,?,?,?,? WHERE changes()>0')
      .bind(randomHex(16),id,actorId,reason.trim(),JSON.stringify(row),JSON.stringify({...nextPeriod,status}),now),
  ]);
  if(!results[0].meta.changes)return {status:409,body:{error:'status_changed',message:'다른 곳에서 수강권이 변경됐습니다. 목록을 새로고침해 주세요.'}};
  return {status:200,body:{ok:true}};
}

export async function revokeOrderAccess(db:D1Database,orderId:string,eventId:string) {
  const now=Date.now();
  await db.batch([
    db.prepare(`INSERT INTO course_access_history(id,grant_id,actor_id,reason,previous_json,next_json,created_at)
      SELECT lower(hex(randomblob(16))),g.id,NULL,?,json_object('status',g.status,'starts_at',g.starts_at,'expires_at',g.expires_at),json_object('status','revoked'),?
      FROM course_access_grants g WHERE g.status='active' AND g.source_type='order' AND g.source_id IN (SELECT id FROM order_items WHERE order_id=?)`).bind('order.refunded:'+eventId,now,orderId),
    db.prepare(`UPDATE course_access_grants SET status='revoked',updated_at=? WHERE source_type='order' AND status='active' AND source_id IN (SELECT id FROM order_items WHERE order_id=?)`).bind(now,orderId),
  ]);
}
