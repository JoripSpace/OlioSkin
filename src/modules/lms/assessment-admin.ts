import { tAdmin, adminHtml as html, withAdminLocale } from '../../admin/locale.ts';
import { Hono } from 'hono';
import { raw } from 'hono/html';
import { richTextLength, sanitizeRichText } from '../posts/rich-text.ts';

import { bodyLimit } from 'hono/body-limit';
import { auditFor } from '../../admin/audit.ts';
import { requireEnabledModule, requireModulePage } from '../../admin/access.ts';
import { adminLayout, formatDate, richDocumentEditor } from '../../admin/ui.ts';
import { isSameOrigin, randomHex } from '../../security.ts';
import type { AppEnv } from '../../types.ts';
import { MAX_ASSESSMENT_OPTIONS, normalizeAssessmentQuestions, safeReview, type AssessmentQuestionInput, type AssessmentReview } from './assessment.ts';

type AssessmentRow={id:string;lesson_id:string;title:string;status:'draft'|'published';pass_percent:number;max_attempts:number|null;required_to_pass:number;created_at:number;updated_at:number};
type QuestionRow={id:string;prompt:string;type:'single'|'multiple';explanation:string;options:Array<{text:string;is_correct:number}>};
type AttemptRow={id:string;name:string;email:string;score:number;passed:number;created_at:number};

function assessmentPage(course:{id:string;title:string},lesson:{id:string;title:string;status:string},assessment:AssessmentRow|null,questions:QuestionRow[],attempts:AttemptRow[],error='',submitted?:{title:string;status:string;passPercent:string;maxAttempts:string;required:boolean;questionCount:number}){
  const questionCount=Math.min(15,Math.max(1,submitted?.questionCount??questions.length+1));
  return adminLayout(tAdmin('차시 퀴즈'),html`<div class="lms-assessment-page">
    <div class="admin-breadcrumb"><a href="/admin/lms">강의·수강</a><span>/</span><a href=${`/admin/lms/courses/${course.id}?tab=lessons`}>${course.title}</a><span>/</span><span>${lesson.title} 퀴즈</span></div>
    <div class="admin-page-heading"><div><h2>차시 퀴즈</h2><p class="muted">${lesson.title}의 확인 문제와 응시 결과를 관리합니다.</p></div><a class="button ghost small" href=${`/admin/lms/courses/${course.id}?tab=lessons`}>차시로 돌아가기</a></div>
    <section class="panel editor-panel lms-assessment-editor">
      <form method="post" action="${`/admin/lms/courses/${course.id}/lessons/${lesson.id}/assessment`}" class="lms-assessment-form" data-quiz-form${error?html` data-admin-form-error="${tAdmin(error)}"`:''}>
        <input type="hidden" name="question_count" value="${String(questionCount)}"/>
        <div class="field-grid lms-assessment-settings">
          <div class="field"><label for="assessment-title">퀴즈 제목</label><input id="assessment-title" name="title" maxlength="120" value="${submitted?.title??assessment?.title??`${lesson.title} 확인 퀴즈`}" required/></div>
          <div class="field"><label for="assessment-pass">통과 점수 (%)</label><input id="assessment-pass" name="pass_percent" type="number" min="0" max="100" value="${submitted?.passPercent??String(assessment?.pass_percent??70)}" required/></div>
          <div class="field"><label for="assessment-attempts">응시 횟수 제한</label><input id="assessment-attempts" name="max_attempts" type="number" min="1" max="50" placeholder="비우면 제한 없음" value="${submitted?.maxAttempts??assessment?.max_attempts??''}"/><small>모든 응시 결과는 회원별로 기록됩니다.</small></div>
          <div class="field"><label for="assessment-status">공개 상태</label><select id="assessment-status" name="status"><option value="draft"${(submitted?.status??assessment?.status)!=='published'?' selected':''}>임시 저장</option><option value="published"${(submitted?.status??assessment?.status)==='published'?' selected':''}>공개</option></select></div>
        </div>
        <label class="lms-assessment-required"><input type="checkbox" name="required_to_pass" value="yes"${submitted?.required??!!assessment?.required_to_pass?' checked':''}/> 통과해야 강의 수료 처리</label>
        <p class="muted lms-assessment-note">필수 퀴즈는 통과 점수 이상을 받아야 수료 진도에 반영됩니다. 공개 퀴즈만 학습자에게 표시됩니다.</p>
        <div class="lms-question-list"><h3>문제 구성 <span>${questions.length}문제</span></h3>
          ${questions.map((question,index)=>questionEditor(question,index))}
          ${questions.length<15?questionEditor(undefined,questions.length):''}
        </div>
        <div class="form-actions"><button class="button" type="submit">퀴즈 저장</button><a class="button ghost" href=${`/admin/lms/courses/${course.id}?tab=lessons`}>취소</a></div>
      </form>
    </section>
    <section class="panel lms-assessment-attempts"><div class="panel-heading"><div><h3>최근 응시 결과</h3><p class="muted">회원별 점수와 제출한 답을 확인합니다.</p></div><span class="panel-count">${attempts.length}건</span></div>
      ${attempts.length?html`<div class="admin-table-wrap"><table class="admin-table"><thead><tr><th class="admin-title-cell">회원</th><th>점수</th><th>결과</th><th>제출일</th><th></th></tr></thead><tbody>${attempts.map(attempt=>html`<tr><td data-label="회원" class="admin-title-cell"><strong>${attempt.name}</strong><small>${attempt.email}</small></td><td data-label="점수">${attempt.score}%</td><td data-label="결과"><span class=${`publish-state ${attempt.passed?'on':'off'}`}>${attempt.passed?tAdmin('통과'):tAdmin('미통과')}</span></td><td data-label="제출일">${formatDate(attempt.created_at)}</td><td data-label="답안"><a class="table-action" href=${`/admin/lms/learning/assessments/${assessment?.id}/attempts/${attempt.id}`}>답안 보기</a></td></tr>`)}</tbody></table></div>`:html`<div class="empty compact-empty">아직 응시 결과가 없습니다.</div>`}
    </section>
  </div>`,'/admin/lms');
}

function questionEditor(question:QuestionRow|undefined,index:number,prefix='question'){
  const options=question?.options??[];
  const multiple=question?.type==='multiple';
  return html`<fieldset class="lms-question" data-question-index="${String(index)}"><legend>${question?`문제 ${index+1}`:tAdmin('새 문제')}</legend>
    <input type="hidden" name="${`question_${index}_id`}" value="${question?.id??''}"/>
    <div class="field"><label for="${prefix}-${index}-prompt">문제</label>${richDocumentEditor(question?.prompt,`question_${index}_prompt`,`${prefix}-${index}-prompt`,'문제')}</div>
    <div class="field"><label for="${prefix}-${index}-type">정답 방식</label><select id="${prefix}-${index}-type" name="question_${index}_type" data-quiz-answer-mode>
      <option value="single"${!multiple?' selected':''}>하나 선택</option><option value="multiple"${multiple?' selected':''}>여러 개 선택</option></select></div>
    <div class="field"><label for="${prefix}-${index}-explanation">정답 해설</label>${richDocumentEditor(question?.explanation,`question_${index}_explanation`,`${prefix}-${index}-explanation`,'정답 해설')}<small>제출 후 학습자에게 표시합니다.</small></div>
    <div class="lms-option-list">
      <div class="lms-option-toolbar">
        <span class="lms-option-heading">선택지 <small>선택지 2~6개를 입력하고 정답을 표시하세요.</small></span>
        <button class="button ghost" type="button" data-quiz-add-option="${MAX_ASSESSMENT_OPTIONS}"${options.length>=MAX_ASSESSMENT_OPTIONS?' disabled':''}>선택지 추가</button>
      </div>
      <div class="lms-option-list" data-quiz-options>${Array.from({length:Math.max(2,options.length)},(_,optionIndex)=> {
      const letter='ABCDEF'[optionIndex];
      const answerName=`question_${index}_correct${multiple ? '_'+optionIndex : ''}`;
      return html`<div class="lms-option">
        <span class="lms-option-letter" aria-hidden="true">${letter}</span>
        <div class="field lms-option-text"><input type="text" name="${`question_${index}_option_${optionIndex}`}" maxlength="500" aria-label="${`문제 ${index+1} 선택지 ${optionIndex+1}`}" placeholder="${`선택지 ${optionIndex+1}`}" value="${options[optionIndex]?.text??''}"/></div>
        <label class="lms-option-correct"><input type="${multiple?'checkbox':'radio'}" name="${answerName}" value="${multiple?'yes':String(optionIndex)}" data-quiz-correct="${optionIndex}" aria-label="${letter+' '+tAdmin('정답')}"${options[optionIndex]?.is_correct?' checked':''}/><span>정답</span></label>
      </div>`;
    })}</div></div>
  </fieldset>`;
}

export function draftLessonQuiz(editorId: string) {
  return html`<div class="lesson-quiz-fields" id="${editorId}-quiz" data-lesson-quiz-draft hidden>
    <p class="muted">작성한 퀴즈는 차시와 함께 저장됩니다.</p>
    <div class="field-grid lms-assessment-settings">
      <div class="field"><label for="${editorId}-quiz-title">퀴즈 제목</label><input id="${editorId}-quiz-title" name="quiz_title" maxlength="120" placeholder="차시 제목 사용"/></div>
      <div class="field"><label for="${editorId}-quiz-status">공개 상태</label><select id="${editorId}-quiz-status" name="quiz_status"><option value="draft">임시 저장</option><option value="published">공개</option></select></div>
      <div class="field"><label for="${editorId}-quiz-pass">통과 점수 (%)</label><input id="${editorId}-quiz-pass" name="quiz_pass_percent" type="number" min="0" max="100" value="70"/></div>
      <div class="field"><label for="${editorId}-quiz-attempts">응시 횟수 제한</label><input id="${editorId}-quiz-attempts" name="quiz_max_attempts" type="number" min="1" max="50" placeholder="비우면 제한 없음"/></div>
    </div>
    <label class="lms-assessment-required"><input name="quiz_required_to_pass" type="checkbox" value="yes"/> 통과해야 강의 수료 처리</label>
    <div class="lms-question-list" data-quiz-questions>${questionEditor(undefined,0,editorId+'-question')}</div>
    <template data-quiz-question-template>${questionEditor(undefined,99,editorId+'-question')}</template>
    <div class="form-actions"><button type="button" class="button ghost small" data-quiz-add-question>문제 추가</button></div>
  </div>`;
}

function optionIsCorrect(data:Record<string,unknown>, question:number, option:number) {
  const key=`question_${question}_correct`;
  return data[key]===String(option) || data[key+'_'+option]==='yes';
}

function parseFormQuestions(data:Record<string,unknown>){
  const count=Number(data.question_count);
  if(!Number.isInteger(count)||count<1||count>15)return null;
  const raw:AssessmentQuestionInput[]=[];
  for(let index=0;index<count;index++){
    const prompt=String(data[`question_${index}_prompt`]??'').trim();
    const explanation=String(data[`question_${index}_explanation`]??'');
    if(prompt.length>30_000||explanation.length>30_000)return null;
    const optionTexts=Array.from({length:MAX_ASSESSMENT_OPTIONS},(_,optionIndex)=>String(data[`question_${index}_option_${optionIndex}`]??'').trim());
    const correct=Array.from({length:MAX_ASSESSMENT_OPTIONS},(_,optionIndex)=>optionIsCorrect(data,index,optionIndex));
    if(optionTexts.some((text,optionIndex)=>!text&&correct[optionIndex]))return null;
    if(!richTextLength(sanitizeRichText(prompt))){if(optionTexts.some(Boolean)||correct.some(Boolean)||richTextLength(sanitizeRichText(explanation)))return null;continue;}
    raw.push({prompt,type:String(data[`question_${index}_type`]??'single') as 'single'|'multiple',explanation,options:optionTexts.map((text,optionIndex)=>({text,isCorrect:correct[optionIndex]}))});
  }
  return normalizeAssessmentQuestions(raw);
}

export function parseLessonQuiz(values: Record<string, unknown>) {
  const title=String(values.title??'').trim(),status=String(values.status??''),passPercent=Number(values.pass_percent);
  const rawMax=String(values.max_attempts??'').trim(),maxAttempts=rawMax===''?null:Number(rawMax);
  const questions=parseFormQuestions(values);
  const required=values.required_to_pass==='yes';
  if(title.length<2||title.length>120||!['draft','published'].includes(status)||!Number.isInteger(passPercent)||passPercent<0||passPercent>100||
    (maxAttempts!==null&&(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>50))||questions===null||(status==='published'&&!questions.length)) return null;
  return {title,status,passPercent,maxAttempts,required,questions};
}

export function lessonQuizStatements(db: D1Database, lessonId: string, assessmentId: string, quiz: NonNullable<ReturnType<typeof parseLessonQuiz>>, now: number, existing = false) {
  const {title,status,passPercent,maxAttempts,required,questions}=quiz;
  const statements = existing ? [
    db.prepare('UPDATE lesson_assessments SET title=?,status=?,pass_percent=?,max_attempts=?,required_to_pass=?,updated_at=? WHERE id=?')
      .bind(title,status,passPercent,maxAttempts,required?1:0,now,assessmentId),
    db.prepare('DELETE FROM lesson_assessment_questions WHERE assessment_id=?').bind(assessmentId),
  ] : [
    db.prepare('INSERT INTO lesson_assessments(id,lesson_id,title,status,pass_percent,max_attempts,required_to_pass,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(assessmentId,lessonId,title,status,passPercent,maxAttempts,required?1:0,now,now),
  ];
  if (!questions.length) return statements;
  const rows = questions.map((question,index) => ({
    ...question, id:randomHex(16), order:index,
    options:question.options.map((option,index) => ({...option,id:randomHex(16),order:index})),
  }));
  const serialized = JSON.stringify(rows);
  statements.push(db.prepare(`INSERT INTO lesson_assessment_questions(id,assessment_id,prompt,question_type,explanation,sort_order)
    SELECT value->>'$.id',?,value->>'$.prompt',value->>'$.type',value->>'$.explanation',value->>'$.order' FROM json_each(?)`).bind(assessmentId,serialized));
  statements.push(db.prepare(`INSERT INTO lesson_assessment_options(id,question_id,option_text,is_correct,sort_order)
    SELECT option.value->>'$.id',question.value->>'$.id',option.value->>'$.text',option.value->>'$.isCorrect',option.value->>'$.order'
    FROM json_each(?) question JOIN json_each(question.value,'$.options') option`).bind(serialized));
  return statements;
}

function submittedQuestions(data:Record<string,unknown>):QuestionRow[]{
  const count=Math.max(0,Math.min(15,Number(data.question_count)||0));
  const result:QuestionRow[]=[];
  for(let index=0;index<count;index++){
    const options=Array.from({length:MAX_ASSESSMENT_OPTIONS},(_,optionIndex)=>({text:String(data[`question_${index}_option_${optionIndex}`]??''),is_correct:optionIsCorrect(data,index,optionIndex)?1:0}));
    const prompt=String(data[`question_${index}_prompt`]??'');
    const explanation=String(data[`question_${index}_explanation`]??'');
    if(!richTextLength(sanitizeRichText(prompt))&&!richTextLength(sanitizeRichText(explanation))&&!options.some(option=>option.text.trim()||option.is_correct))continue;
    result.push({id:String(data[`question_${index}_id`]??''),prompt,type:String(data[`question_${index}_type`]??'single')==='multiple'?'multiple':'single',explanation,options});
  }
  return result;
}

export function registerLmsAssessmentAdminPages(app:Hono<AppEnv>){
  app.use('/admin/lms/courses/:courseId/lessons/:lessonId/assessment',bodyLimit({maxSize:1_700_000}));
  app.get('/admin/lms/courses/:courseId/lessons/:lessonId/assessment',async c=>{
    const denied=await requireModulePage(c,'lms');if(denied)return denied;
    const [course,lesson]=await Promise.all([
      c.env.DB.prepare('SELECT id,title FROM courses WHERE id=?').bind(c.req.param('courseId')).first<{id:string;title:string}>(),
      c.env.DB.prepare('SELECT id,course_id,title,status FROM lessons WHERE id=? AND course_id=?').bind(c.req.param('lessonId'),c.req.param('courseId')).first<{id:string;course_id:string;title:string;status:string}>(),
    ]);
    if(!course||!lesson)return c.notFound();
    const assessment=await c.env.DB.prepare('SELECT * FROM lesson_assessments WHERE lesson_id=?').bind(lesson.id).first<AssessmentRow>();
    const [questionRows,attemptRows]=assessment?await Promise.all([
      c.env.DB.prepare(`SELECT q.id,q.prompt,q.question_type type,q.explanation FROM lesson_assessment_questions q WHERE q.assessment_id=? ORDER BY q.sort_order,q.id`).bind(assessment.id).all<Omit<QuestionRow,'options'>>(),
      c.env.DB.prepare(`SELECT a.id,u.name,u.email,a.score,a.passed,a.created_at FROM lesson_assessment_attempts a JOIN users u ON u.id=a.user_id WHERE a.assessment_id=? ORDER BY a.created_at DESC,a.id DESC LIMIT 30`).bind(assessment.id).all<AttemptRow>(),
    ]):[{results:[] as Omit<QuestionRow,'options'>[]},{results:[] as AttemptRow[]}];
    const optionRows=assessment&&questionRows.results.length?await c.env.DB.prepare(`SELECT o.question_id,o.option_text text,o.is_correct,o.sort_order FROM lesson_assessment_options o JOIN lesson_assessment_questions q ON q.id=o.question_id WHERE q.assessment_id=? ORDER BY q.sort_order,q.id,o.sort_order`).bind(assessment.id).all<{question_id:string;text:string;is_correct:number;sort_order:number}>():{results:[]};
    const questions=questionRows.results.map(question=>({...question,options:optionRows.results.filter(option=>option.question_id===question.id).map(option=>({text:option.text,is_correct:option.is_correct}))}));
    return c.html(withAdminLocale(c.get('adminLocale'), () => assessmentPage(course,lesson,assessment,questions,attemptRows.results)));
  });
  app.post('/admin/lms/courses/:courseId/lessons/:lessonId/assessment',async c=>{
    const denied=requireEnabledModule(c,'lms');if(denied)return denied;
    if(!isSameOrigin(c))return c.text('요청 출처를 확인할 수 없습니다.',403);
    const [lesson,data]=await Promise.all([
      c.env.DB.prepare('SELECT id,course_id,title,status FROM lessons WHERE id=? AND course_id=?').bind(c.req.param('lessonId'),c.req.param('courseId')).first<{id:string;course_id:string;title:string;status:string}>(),
      c.req.parseBody(),
    ]);
    if(!lesson)return c.notFound();
    const values=data as Record<string,unknown>;
    const status=String(values.status??''),passPercent=Number(values.pass_percent),rawMax=String(values.max_attempts??'').trim(),maxAttempts=rawMax===''?null:Number(rawMax),required=values.required_to_pass==='yes';
    const quiz=parseLessonQuiz(values);
    if(!quiz){
      const course=await c.env.DB.prepare('SELECT id,title FROM courses WHERE id=?').bind(lesson.course_id).first<{id:string;title:string}>();
      const assessment=await c.env.DB.prepare('SELECT * FROM lesson_assessments WHERE lesson_id=?').bind(lesson.id).first<AssessmentRow>();
      const attempts=assessment?await c.env.DB.prepare(`SELECT a.id,u.name,u.email,a.score,a.passed,a.created_at FROM lesson_assessment_attempts a JOIN users u ON u.id=a.user_id WHERE a.assessment_id=? ORDER BY a.created_at DESC LIMIT 30`).bind(assessment.id).all<AttemptRow>():{results:[]};
      if(!course)return c.notFound();
      const displayAssessment=assessment?{...assessment,title:String(values.title??assessment.title),status:String(status) as 'draft'|'published',pass_percent:Number.isFinite(passPercent)?passPercent:assessment.pass_percent,max_attempts:maxAttempts,required_to_pass:required?1:0}:null;
      return c.html(withAdminLocale(c.get('adminLocale'), () => assessmentPage(course,lesson,displayAssessment,submittedQuestions(values),attempts.results,'공개 퀴즈에는 정답이 있는 문제와 선택지가 필요합니다. 문항·통과 점수·응시 제한을 확인해 주세요.',{title:String(values.title??''),status,passPercent:String(values.pass_percent??''),maxAttempts:rawMax,required,questionCount:Math.max(1,Math.min(15,Number(values.question_count)||1))})),400);
    }
    const existing=await c.env.DB.prepare('SELECT id FROM lesson_assessments WHERE lesson_id=?').bind(lesson.id).first<{id:string}>();
    const assessmentId=existing?.id??randomHex(16),now=Date.now();
    await c.env.DB.batch(lessonQuizStatements(c.env.DB,lesson.id,assessmentId,quiz,now,Boolean(existing)));
    await auditFor(c,'assessment.update','assessment',assessmentId,{courseId:lesson.course_id,lessonId:lesson.id,status,required}).run();
    return c.redirect(`/admin/lms/courses/${lesson.course_id}/lessons/${lesson.id}/assessment`,303);
  });
  app.get('/admin/lms/learning/assessments/:assessmentId/attempts/:attemptId',async c=>{
    const denied=await requireModulePage(c,'lms');if(denied)return denied;
    const row=await c.env.DB.prepare(`SELECT at.id,at.score,at.passed,at.created_at,at.review_json,u.name,u.email,a.id assessment_id,a.title,c.id course_id,c.title course_title,l.id lesson_id,l.title lesson_title FROM lesson_assessment_attempts at JOIN users u ON u.id=at.user_id JOIN lesson_assessments a ON a.id=at.assessment_id JOIN lessons l ON l.id=a.lesson_id JOIN courses c ON c.id=l.course_id WHERE at.id=? AND a.id=?`).bind(c.req.param('attemptId'),c.req.param('assessmentId')).first<{id:string;score:number;passed:number;created_at:number;review_json:string;name:string;email:string;assessment_id:string;title:string;course_id:string;course_title:string;lesson_id:string;lesson_title:string}>();
    if(!row)return c.notFound();
    const review=safeReview(row.review_json);
    return c.html(withAdminLocale(c.get('adminLocale'), () => adminLayout(tAdmin('퀴즈 답안'),html`<div class="admin-breadcrumb"><a href=${`/admin/lms/courses/${row.course_id}/lessons/${row.lesson_id}/assessment`}>${row.course_title} · ${row.lesson_title} 퀴즈</a><span>/</span><span>응시 답안</span></div><div class="admin-page-heading"><div><h2>응시 답안</h2><p class="muted">${row.name} · ${row.email} · ${formatDate(row.created_at)}</p></div><a class="button ghost small" href=${`/admin/lms/courses/${row.course_id}/lessons/${row.lesson_id}/assessment`}>퀴즈로 돌아가기</a></div><section class="panel lms-attempt-summary"><strong>${row.score}%</strong><span class=${`publish-state ${row.passed?'on':'off'}`}>${row.passed?tAdmin('통과'):tAdmin('미통과')}</span><small>${row.title}</small></section><section class="lms-review-list">${review.map((question,index)=>html`<article class="panel lms-review-question"><div class="panel-heading"><h3>${index+1}. ${tAdmin('문제')}</h3><div class="lms-quiz-rich">${raw(question.promptHtml ?? sanitizeRichText(question.prompt))}</div><span class=${`publish-state ${question.correct?'on':'off'}`}>${question.correct?tAdmin('정답'):tAdmin('오답')}</span></div><ul>${question.options.map(option=>html`<li class=${option.isCorrect?'is-correct':''}>${option.text}${question.selectedOptionIds.includes(option.id)?html` <strong>회원 선택</strong>`:''}${option.isCorrect?html` <strong>정답</strong>`:''}</li>`)}</ul>${question.explanation?html`<div class="lms-review-explanation lms-quiz-rich">${raw(question.explanationHtml ?? sanitizeRichText(question.explanation))}</div>`:''}</article>`)}</section>`,'/admin/lms')));
  });
}
