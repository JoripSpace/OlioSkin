import { richTextLength, richTextPlainText, sanitizeRichText } from '../posts/rich-text.ts';
import { enrollmentAccessSql } from './grants.ts';
import { canLearn, type EnrollmentPeriod } from './access.ts';
import { randomHex } from '../../security.ts';
import { refreshEnrollmentCompletion } from './service.ts';

export const MAX_ASSESSMENT_OPTIONS = 6;

export type AssessmentOption = { id:string; text:string; isCorrect:boolean };
export type AssessmentQuestion = { id:string; prompt:string; type:'single'|'multiple'; explanation:string; options:AssessmentOption[] };
export type AssessmentQuestionInput = { prompt:string; type:'single'|'multiple'; explanation:string; options:Array<{text:string;isCorrect:boolean}> };
export type AssessmentReview = { questionId:string; prompt:string; type:'single'|'multiple'; selectedOptionIds:string[]; correctOptionIds:string[]; explanation:string; promptHtml?:string; explanationHtml?:string; correct:boolean; options:Array<{id:string;text:string;isCorrect:boolean}> };

function quizText(value: string) {
  return sanitizeRichText(value).replace(/<img\b[^>]*>/gi,'');
}

function quizReviewText(prompt: string, explanation: string) {
  const promptHtml=quizText(prompt),explanationHtml=quizText(explanation);
  return {prompt:richTextPlainText(promptHtml),promptHtml,explanation:richTextPlainText(explanationHtml),explanationHtml};
}

export function normalizeAssessmentQuestions(value:unknown):AssessmentQuestionInput[]|null {
  if(!Array.isArray(value)||value.length>15)return null;
  const questions:AssessmentQuestionInput[]=[];
  for(const item of value){
    if(!item||typeof item!=='object'||Array.isArray(item))return null;
    const row=item as Record<string,unknown>;
    if((typeof row.prompt==='string'&&row.prompt.length>30_000)||(typeof row.explanation==='string'&&row.explanation.length>30_000))return null;
    const prompt=quizText(typeof row.prompt==='string'?row.prompt:'');
    const type=row.type;
    const explanation=quizText(typeof row.explanation==='string'?row.explanation:'');
    const promptLength=richTextLength(prompt);
    if(promptLength<2||promptLength>1000||(type!=='single'&&type!=='multiple')||richTextLength(explanation)>3000)return null;
    if(!Array.isArray(row.options))return null;
    const options:Array<{text:string;isCorrect:boolean}>=[];
    for(const raw of row.options){
      if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;
      const option=raw as Record<string,unknown>;
      const text=typeof option.text==='string'?option.text.trim():'';
      if(!text)continue;
      if(text.length>500||typeof option.isCorrect!=='boolean')return null;
      options.push({text,isCorrect:option.isCorrect});
    }
    const correctCount=options.filter(option=>option.isCorrect).length;
    if(options.length<2||options.length>MAX_ASSESSMENT_OPTIONS||correctCount<1||(type==='single'&&correctCount!==1))return null;
    questions.push({prompt,type,explanation,options});
  }
  return questions;
}

export function gradeAssessment(questions:AssessmentQuestion[],answers:unknown,passPercent:number){
  if(!Array.isArray(questions)||!questions.length||!answers||typeof answers!=='object'||Array.isArray(answers)||!Number.isInteger(passPercent)||passPercent<0||passPercent>100)return null;
  const answerMap=answers as Record<string,unknown>;
  if(Object.keys(answerMap).some(key=>!questions.some(question=>question.id===key)))return null;
  let correctCount=0;
  const normalizedAnswers:Record<string,string[]>={};
  const review:AssessmentReview[]=[];
  for(const question of questions){
    const raw=answerMap[question.id];
    const selected=Array.isArray(raw)?raw:typeof raw==='string'?[raw]:[];
    if(!selected.length||selected.some(id=>typeof id!=='string')||new Set(selected).size!==selected.length)return null;
    const selectedIds=selected as string[];
    const optionIds=new Set(question.options.map(option=>option.id));
    if(selectedIds.some(id=>!optionIds.has(id))||(question.type==='single'&&selectedIds.length!==1))return null;
    const expected=question.options.filter(option=>option.isCorrect).map(option=>option.id).sort();
    const actual=[...selectedIds].sort();
    const correct=expected.length===actual.length&&expected.every((id,index)=>id===actual[index]);
    if(correct)correctCount++;
    normalizedAnswers[question.id]=selectedIds;
    review.push({questionId:question.id,...quizReviewText(question.prompt,question.explanation),type:question.type,selectedOptionIds:selectedIds,correctOptionIds:expected,correct,options:question.options.map(option=>({id:option.id,text:option.text,isCorrect:option.isCorrect}))});
  }
  const score=Math.round(correctCount*100/questions.length);
  return {score,passed:score>=passPercent,answers:normalizedAnswers,review};
}

export async function studentAssessment(db:D1Database,lessonId:string,enrollmentId:string){
  const assessment=await db.prepare(`SELECT id,title,pass_percent,max_attempts FROM lesson_assessments WHERE lesson_id=? AND status='published'`).bind(lessonId).first<{id:string;title:string;pass_percent:number;max_attempts:number|null}>();
  if(!assessment)return null;
  const [questions,attempts]=await Promise.all([
    db.prepare(`SELECT id,prompt,question_type type,explanation,sort_order FROM lesson_assessment_questions WHERE assessment_id=? ORDER BY sort_order,id`).bind(assessment.id).all<{id:string;prompt:string;type:'single'|'multiple';explanation:string;sort_order:number}>(),
    db.prepare(`SELECT id,score,passed,created_at,review_json FROM lesson_assessment_attempts WHERE assessment_id=? AND enrollment_id=? ORDER BY created_at DESC,id DESC`).bind(assessment.id,enrollmentId).all<{id:string;score:number;passed:number;created_at:number;review_json:string}>(),
  ]);
  const options=questions.results.length?await db.prepare(`SELECT o.id,o.question_id,o.option_text text,o.sort_order FROM lesson_assessment_options o JOIN lesson_assessment_questions q ON q.id=o.question_id WHERE q.assessment_id=? ORDER BY q.sort_order,q.id,o.sort_order,o.id`).bind(assessment.id).all<{id:string;question_id:string;text:string;sort_order:number}>():{results:[]};
  const attemptRows=attempts.results;
  return {
    id:assessment.id,title:assessment.title,passPercent:assessment.pass_percent,maxAttempts:assessment.max_attempts,
    attemptsUsed:attemptRows.length,canSubmit:assessment.max_attempts===null||attemptRows.length<assessment.max_attempts,
    latestAttempt:attemptRows[0]?{id:attemptRows[0].id,score:attemptRows[0].score,passed:!!attemptRows[0].passed,createdAt:attemptRows[0].created_at,review:safeReview(attemptRows[0].review_json)}:null,
    questions:questions.results.map(question=>({id:question.id,prompt:richTextPlainText(question.prompt),promptHtml:quizText(question.prompt),type:question.type,options:options.results.filter(option=>option.question_id===question.id).map(option=>({id:option.id,text:option.text}))})),
  };
}

export async function submitAssessmentAttempt(db:D1Database,userId:string,assessmentId:string,answers:unknown){
  const now=Date.now();
  const row=await db.prepare(`SELECT a.id,a.title,a.pass_percent,a.max_attempts,a.status,l.id lesson_id,l.course_id,e.id enrollment_id,e.status enrollment_status,e.starts_at,e.expires_at FROM lesson_assessments a JOIN lessons l ON l.id=a.lesson_id JOIN courses c ON c.id=l.course_id JOIN enrollments e ON e.course_id=l.course_id AND e.user_id=? WHERE a.id=? AND a.status='published' AND l.status='published' AND l.archived=0 AND c.status='published' AND e.status IN ('active','completed') AND ${enrollmentAccessSql} LIMIT 1`).bind(userId,assessmentId,now,now).first<{id:string;title:string;pass_percent:number;max_attempts:number|null;status:string;lesson_id:string;course_id:string;enrollment_id:string;enrollment_status:string;starts_at:number|null;expires_at:number|null}>();
  if(!row||!canLearn({status:row.enrollment_status,starts_at:row.starts_at,expires_at:row.expires_at} as EnrollmentPeriod))return {status:403,body:{error:'assessment_access_denied'}};
  const questions=await db.prepare(`SELECT id,prompt,question_type type,explanation FROM lesson_assessment_questions WHERE assessment_id=? ORDER BY sort_order,id`).bind(assessmentId).all<{id:string;prompt:string;type:'single'|'multiple';explanation:string}>();
  if(!questions.results.length)return {status:409,body:{error:'assessment_unavailable'}};
  const options=await db.prepare(`SELECT o.id,o.question_id,o.option_text text,o.is_correct FROM lesson_assessment_options o JOIN lesson_assessment_questions q ON q.id=o.question_id WHERE q.assessment_id=? ORDER BY q.sort_order,q.id,o.sort_order,o.id`).bind(assessmentId).all<{id:string;question_id:string;text:string;is_correct:number}>();
  const graded=gradeAssessment(questions.results.map(question=>({id:question.id,prompt:question.prompt,type:question.type,explanation:question.explanation,options:options.results.filter(option=>option.question_id===question.id).map(option=>({id:option.id,text:option.text,isCorrect:option.is_correct===1}))})),answers,row.pass_percent);
  if(!graded)return {status:400,body:{error:'invalid_answers'}};
  const attempts=await db.prepare(`SELECT COUNT(*) count FROM lesson_assessment_attempts WHERE assessment_id=? AND enrollment_id=?`).bind(assessmentId,row.enrollment_id).first<{count:number}>();
  if(row.max_attempts!==null&&Number(attempts?.count||0)>=row.max_attempts)return {status:409,body:{error:'attempt_limit_reached'}};
  const attemptId=randomHex(16);
  const inserted=await db.prepare(`INSERT INTO lesson_assessment_attempts(id,assessment_id,enrollment_id,user_id,score,passed,answers_json,review_json,created_at) SELECT ?,a.id,?,?,?, ?,?,?,? FROM lesson_assessments a JOIN enrollments e ON e.id=? WHERE a.id=? AND a.status='published' AND (a.max_attempts IS NULL OR (SELECT COUNT(*) FROM lesson_assessment_attempts WHERE assessment_id=a.id AND enrollment_id=e.id)<a.max_attempts) AND e.user_id=? AND e.status IN ('active','completed') AND ${enrollmentAccessSql}`).bind(attemptId,row.enrollment_id,userId,graded.score,graded.passed?1:0,JSON.stringify(graded.answers),JSON.stringify(graded.review),now,row.enrollment_id,assessmentId,userId,now,now).run();
  if(!inserted.meta.changes)return {status:409,body:{error:'attempt_limit_reached'}};
  const completion=await refreshEnrollmentCompletion(db,row.enrollment_id,assessmentId);
  return {status:201,body:{ok:true,attemptId,score:graded.score,passed:graded.passed,passPercent:row.pass_percent,attemptsUsed:Number(attempts?.count||0)+1,maxAttempts:row.max_attempts,review:graded.review,completed:completion.completed}};
}

export function safeReview(value:string){
  try {
    const parsed=JSON.parse(value);
    if(!Array.isArray(parsed)) return [];
    return (parsed as AssessmentReview[]).map(question => ({
      ...question,
      ...quizReviewText(question.promptHtml ?? question.prompt, question.explanationHtml ?? question.explanation),
    }));
  } catch { return []; }
}
