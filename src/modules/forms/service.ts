import { encryptJson, hashPassword, hashOpaqueToken, randomHex } from '../../security.ts';

export type FormField={key:string;label:string;type:'text'|'textarea'|'email'|'tel'|'select'|'number'|'date';required:boolean;options:string[]};
export type FormRow={id:string;slug:string;title:string;description:string;kind:'generic'|'consultation'|'event';reply_enabled?:number;notify_enabled?:number;fields_json:string;consent_text:string;enabled:number;opens_at:number|null;closes_at:number|null;event_at:number|null;location:string;capacity:number|null;created_at:number;updated_at:number};
export const submissionStatuses=['received','reviewing','completed','cancelled'] as const;
export type SubmissionStatus=typeof submissionStatuses[number];
export const submissionLabels={received:'신규',reviewing:'처리 중',completed:'처리 완료',cancelled:'취소'};

export function readFields(input:unknown):FormField[]|null {
  if(!Array.isArray(input)||input.length<1||input.length>16)return null;
  const result:FormField[]=[],keys=new Set<string>();
  for(const field of input){
    if(!field||typeof field!=='object'||Array.isArray(field))return null;
    const key=typeof field.key==='string'?field.key.trim():'',label=typeof field.label==='string'?field.label.trim():'';
    if(!/^[a-z][a-z0-9_]{0,39}$/.test(key)||keys.has(key)||!label||label.length>80||!['text','textarea','email','tel','select','number','date'].includes(field.type)||typeof field.required!=='boolean')return null;
    const options=field.type==='select'&&Array.isArray(field.options)?field.options:[];
    if(options.length>50||options.some((x:unknown)=>typeof x!=='string'||!x.trim()||x.length>100)||field.type==='select'&&!options.length)return null;
    keys.add(key);result.push({key,label,type:field.type,required:field.required,options:[...new Set<string>(options.map((x:string)=>x.trim()))]});
  }
  return result;
}

export function formAvailability(form:FormRow,now=Date.now()){
  if(!form.enabled)return 'disabled';
  if(form.opens_at!==null&&form.opens_at>now)return 'scheduled';
  if(form.closes_at!==null&&form.closes_at<=now)return 'closed';
  return 'open';
}

export function readValues(fields:FormField[],input:unknown){
  if(!input||typeof input!=='object'||Array.isArray(input))return null;
  const source=input as Record<string,unknown>,values:Record<string,string>={};
  if(Object.keys(source).some(key=>!fields.some(field=>field.key===key)))return null;
  for(const field of fields){
    const raw=source[field.key]??'';
    if(typeof raw!=='string')return null;
    const value=raw.trim();
    if(value.length>(field.type==='textarea'?5000:500)||field.required&&!value)return null;
    if(value){
      if(field.type==='email'&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))return null;
      if(field.type==='tel'&&!/^[+\d() .-]{6,40}$/.test(value))return null;
      if(field.type==='select'&&!field.options.includes(value))return null;
      if(field.type==='number'&&(!Number.isFinite(Number(value))||!/^-?\d+(?:\.\d+)?$/.test(value)))return null;
      if(field.type==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(value)||!Number.isFinite(Date.parse(value))||new Date(value).toISOString().slice(0,10)!==value))return null;
    }
    values[field.key]=value;
  }
  return values;
}

export async function submitForm(db:D1Database,form:FormRow,input:Record<string,unknown>,key:string,encryptionKey:string,salt:string,notify=false){
  if(!/^[a-zA-Z0-9_-]{16,100}$/.test(key))return {status:400,body:{error:'invalid_idempotency_key'}};
  const rawValues=input.values&&typeof input.values==='object'&&!Array.isArray(input.values)?input.values as Record<string,unknown>:{};
  const requestHash=await hashOpaqueToken(JSON.stringify({version:input.version,consent:input.consent,values:Object.fromEntries(Object.keys(rawValues).sort().map(key=>[key,rawValues[key]]))}),salt);
  const duplicate=await db.prepare('SELECT id,request_hash FROM form_submissions WHERE form_id=? AND idempotency_key=?').bind(form.id,key).first<{id:string;request_hash:string}>();
  if(duplicate)return duplicate.request_hash===requestHash?{status:200,body:{ok:true,id:duplicate.id,duplicate:true}}:{status:409,body:{error:'idempotency_conflict'}};
  const now=Date.now(),fields=readFields(JSON.parse(form.fields_json));
  if(!fields||!form.consent_text.trim()||input.consent!==true||input.website)return {status:400,body:{error:'invalid_input'}};
  if(input.version!==form.updated_at)return {status:409,body:{error:'form_changed',message:'신청 항목이 변경되었습니다. 새로고침 후 다시 확인해 주세요.'}};
  if(formAvailability(form,now)!=='open')return {status:409,body:{error:'form_closed'}};
  const values=readValues(fields,input.values);
  if(!values)return {status:400,body:{error:'invalid_fields',message:'입력값과 필수 항목을 확인해 주세요.'}};
  const password = typeof input.password === 'string' ? input.password : '';
  if (form.reply_enabled && (password.length < 8 || password.length > 72)) return {status:400,body:{error:'invalid_password',message:'답변 조회 비밀번호는 8~72자로 입력해 주세요.'}};
  const credentials = form.reply_enabled ? await hashPassword(password) : null;
  const id=randomHex(16),cipher=await encryptJson(values,encryptionKey);
  try {
    const insert=db.prepare(`INSERT INTO form_submissions(id,form_id,payload_cipher,schema_json,consent_text,consent_at,idempotency_key,request_hash,created_at,updated_at,password_salt,password_hash)
      SELECT ?,id,?,?,?,?,?,?,?,?,?,? FROM forms WHERE id=? AND enabled=1 AND updated_at=? AND (opens_at IS NULL OR opens_at<=?) AND (closes_at IS NULL OR closes_at>?)
      AND (capacity IS NULL OR (SELECT COUNT(*) FROM form_submissions WHERE form_id=forms.id AND status!='cancelled')<capacity)`)
      .bind(id,cipher,form.fields_json,form.consent_text,now,key,requestHash,now,now,credentials?.salt??null,credentials?.hash??null,form.id,form.updated_at,now,now);
    const inserted = notify && form.notify_enabled ? (await db.batch([
      insert,
      db.prepare(`INSERT INTO outbox_events(id,event_type,aggregate_type,aggregate_id,payload_json,status,attempts,available_at,created_at)
        SELECT ?,'email.form_received','form_submission',id,'{}','pending',0,?,? FROM form_submissions WHERE id=?`)
        .bind(randomHex(16),now,now,id),
    ]))[0] : await insert.run();
    if(!inserted.meta.changes)return {status:409,body:{error:'form_unavailable',message:'접수가 마감되었거나 신청 항목이 변경되었습니다.'}};
    return {status:201,body:{ok:true,id}};
  }catch(error){
    if(error instanceof Error&&/unique/i.test(error.message)){
      const previous=await db.prepare('SELECT id,request_hash FROM form_submissions WHERE form_id=? AND idempotency_key=?').bind(form.id,key).first<{id:string;request_hash:string}>();
      if(previous)return previous.request_hash===requestHash?{status:200,body:{ok:true,id:previous.id,duplicate:true}}:{status:409,body:{error:'idempotency_conflict'}};
    }
    throw error;
  }
}

export async function changeSubmissionStatus(db:D1Database,id:string,status:SubmissionStatus,note:string|null,actor:string){
  if(!submissionStatuses.includes(status)||(note?.length??0)>5000)return {status:400,body:{error:'invalid_input'}};
  const existing=await db.prepare('SELECT status,form_id FROM form_submissions WHERE id=?').bind(id).first<{status:string;form_id:string}>();
  if(!existing)return {status:404,body:{error:'not_found'}};
  // Cancelled applications must be submitted again so a reclaimed seat cannot overbook an event.
  if(existing.status==='cancelled'&&status!=='cancelled')return {status:409,body:{error:'resubmission_required',message:'취소한 신청은 새로 접수해야 합니다.'}};
  const now=Date.now();
  const results=await db.batch([
    db.prepare('UPDATE form_submissions SET status=?,internal_note=COALESCE(?,internal_note),updated_at=? WHERE id=? AND status=?').bind(status,note,now,id,existing.status),
    db.prepare(`INSERT INTO form_submission_history(id,submission_id,previous_status,next_status,actor_id,created_at) SELECT ?,?,?,?,?,? WHERE changes()>0`).bind(randomHex(16),id,existing.status,status,actor,now),
  ]);
  return results[0].meta.changes?{status:200,body:{ok:true}}:{status:409,body:{error:'status_changed'}};
}

export async function replyToSubmission(db: D1Database, id: string, body: string, actor: string) {
  if (!body || body.length > 5000) return false;
  const now = Date.now(), replyId = randomHex(16);
  // A duplicate click cannot publish the same reply twice. Cancelled seats stay released.
  const [reply] = await db.batch([
    db.prepare(`INSERT INTO form_submission_replies(id,submission_id,body,actor_id,created_at)
      SELECT ?,id,?,?,? FROM form_submissions WHERE id=? AND password_hash IS NOT NULL AND status!='cancelled'
      AND NOT EXISTS (SELECT 1 FROM form_submission_replies WHERE submission_id=? AND body=? AND created_at>=?)`)
      .bind(replyId,body,actor,now,id,id,body,now-60000),
    db.prepare(`INSERT INTO form_submission_history(id,submission_id,previous_status,next_status,actor_id,created_at)
      SELECT ?,id,status,'completed',?,? FROM form_submissions WHERE id=? AND status!='completed'
      AND EXISTS (SELECT 1 FROM form_submission_replies WHERE id=?)`).bind(randomHex(16),actor,now,id,replyId),
    db.prepare(`UPDATE form_submissions SET status='completed',updated_at=? WHERE id=?
      AND EXISTS (SELECT 1 FROM form_submission_replies WHERE id=?)`).bind(now,id,replyId),
  ]);
  return Boolean(reply.meta.changes);
}
