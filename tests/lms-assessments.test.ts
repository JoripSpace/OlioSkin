import assert from 'node:assert/strict';
import test from 'node:test';
import { Hono } from 'hono';
import { memoryD1 } from './support/sqlite.ts';
import { grantEnrollment, updateLessonProgress } from '../src/modules/lms/service.ts';
import { gradeAssessment, normalizeAssessmentQuestions, studentAssessment, submitAssessmentAttempt, type AssessmentQuestion } from '../src/modules/lms/assessment.ts';
import { registerLmsAssessmentAdminPages } from '../src/modules/lms/assessment-admin.ts';
import { registerLmsLearningAdminPages } from '../src/modules/lms/learning-admin.ts';
import { issueAdminSession, readAdminSession } from '../src/security.ts';
import type { AppEnv } from '../src/types.ts';

const userId='c'.repeat(32);
const environment=(db:D1Database)=>({DB:db,STORAGE:{} as R2Bucket,SESSION_HASH_SALT:'fixture-salt',DATA_ENCRYPTION_KEY:'fixture-encryption-key'});
const execution={waitUntil() {},passThroughOnException(){}} as ExecutionContext;

test('quiz authoring rejects invalid answer keys and grades single and multiple choice exactly',()=>{
  const valid=normalizeAssessmentQuestions([{prompt:'Choose both',type:'multiple',explanation:'Both facts are supported.',options:[{text:'A',isCorrect:true},{text:'B',isCorrect:true},{text:'C',isCorrect:false}]}]);
  assert.equal(valid?.length,1);
  assert.equal(normalizeAssessmentQuestions([{prompt:'One answer',type:'single',explanation:'',options:[{text:'A',isCorrect:true},{text:'B',isCorrect:true}]}]),null);
  const question:AssessmentQuestion={id:'q1',prompt:'Pick the answer',type:'single',explanation:'The first choice is correct.',options:[{id:'o1',text:'Correct',isCorrect:true},{id:'o2',text:'Wrong',isCorrect:false}]};
  assert.equal(gradeAssessment([question],{q1:['o1']},70)?.passed,true);
  assert.equal(gradeAssessment([question],{q1:['o2']},70)?.score,0);
  assert.equal(gradeAssessment([question],{q1:['unknown']},70),null);
});

test('learning report applies search and status filters and exports CSV',async()=>{
  const {db,sqlite,close}=memoryD1();
  try{
    const now=Date.now();
    sqlite.exec(`INSERT INTO users(id,email,name,status,created_at,updated_at,email_verified_at) VALUES('${userId}','learner@example.test','학습자','active',${now},${now},${now});
      INSERT INTO courses(id,slug,title,description,status,access_type,duration_days,created_at,updated_at) VALUES('course-report','report-course','보고서 강의','설명','published','paid',NULL,${now},${now});
      INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,is_preview,video_url,duration_seconds,created_at,updated_at) VALUES('lesson-report','course-report','보고서 차시','내용',1,'published',1,0,'',0,${now},${now});
      INSERT INTO admin_accounts(username,password_salt,password_hash,updated_at,role,status,setup_completed) VALUES('admin','fixture','fixture',${now},'super_admin','active',1);`);
    const enrollment=await grantEnrollment(db,userId,'course-report','admin',null,'admin',null);
    await updateLessonProgress(db,userId,'course-report','lesson-report',false,0);
    const sessionApp=new Hono<AppEnv>();sessionApp.get('/',async c=>{await issueAdminSession(c,'admin');return c.text('ok')});
    const session=await sessionApp.fetch(new Request('https://example.test/'),environment(db),execution);
    const cookie=session.headers.get('Set-Cookie')!.split(';')[0];
    const app=new Hono<AppEnv>();app.use('*',async(c,next)=>{c.set('enabledModuleIds',new Set(['lms']));const actor=await readAdminSession(c);if(actor)c.set('adminActor',actor);await next()});registerLmsLearningAdminPages(app);registerLmsAssessmentAdminPages(app);
    const request=(path:string)=>app.fetch(new Request('https://example.test'+path,{headers:{Cookie:cookie}}),environment(db),execution);
    const page=await request('/admin/lms/learning?q=learner&state=active');
    assert.equal(page.status,200);
    const pageText=await page.text();assert.ok(pageText.includes('보고서 강의'));assert.ok(pageText.includes('학습 중'));assert.ok(pageText.includes('CSV 다운로드'));assert.match(pageText,/value="learner"[^>]+placeholder="이름, 이메일 또는 강의명"/);
    const unfilteredPage=await request('/admin/lms/learning');const unfilteredHtml=await unfilteredPage.text();assert.match(unfilteredHtml,/value=""[^>]+placeholder="이름, 이메일 또는 강의명"/);assert.doesNotMatch(unfilteredHtml,/value="placeholder=/);
    const quizPage=await request('/admin/lms/courses/course-report/lessons/lesson-report/assessment');assert.equal(quizPage.status,200);const quizHtml=await quizPage.text();assert.match(quizHtml,/placeholder="비우면 제한 없음" value=""/);assert.match(quizHtml,/aria-label="문제 1 선택지 1" placeholder="선택지 1" value=""/);assert.doesNotMatch(quizHtml,/value="(?:aria-label|placeholder)=/);
    const invalidQuiz = await app.fetch(new Request('https://example.test/admin/lms/courses/course-report/lessons/lesson-report/assessment', {
      method: 'POST',
      headers: { Cookie: cookie, Origin: 'https://example.test' },
      body: new URLSearchParams({
        title: '검토 중인 퀴즈', status: 'published', pass_percent: '70', question_count: '1',
        question_0_prompt: '작성한 문제', question_0_type: 'single',
        question_0_option_0: '첫 선택지', question_0_option_1: '둘째 선택지',
      }),
    }), environment(db), execution);
    assert.equal(invalidQuiz.status, 400);
    const invalidQuizHtml = await invalidQuiz.text();
    assert.match(invalidQuizHtml, /data-admin-form-error="공개 퀴즈에는 정답이 있는 문제와 선택지가 필요합니다\./);
    assert.doesNotMatch(invalidQuizHtml, /class="form-alert error"/);
    assert.match(invalidQuizHtml, /value="검토 중인 퀴즈"/);
    assert.match(invalidQuizHtml, /value="첫 선택지"/);
    const csv=await request('/admin/lms/learning.csv?q=learner&state=active');
    assert.equal(csv.status,200);assert.ok((csv.headers.get('Content-Type')||'').includes('text/csv'));assert.ok((await csv.text()).includes('보고서 강의'));
    assert.doesNotMatch(unfilteredHtml, /lms-report-summary|수강생 현황 요약/);
    const day = 86_400_000;
    const fixtures = [
      { id: 'stalled', title: '정체 강의', enrolledAt: now - 20 * day, expiresAt: null, status: 'active' },
      { id: 'expiring', title: '임박 강의', enrolledAt: now, expiresAt: now + day, status: 'active' },
      { id: 'completed', title: '수료 강의', enrolledAt: now, expiresAt: null, status: 'completed' },
      { id: 'expired', title: '만료 강의', enrolledAt: now - 2 * day, expiresAt: now - day, status: 'active' },
      { id: 'cancelled', title: '취소 강의', enrolledAt: now, expiresAt: null, status: 'cancelled' },
    ];
    for (const sample of fixtures) {
      sqlite.prepare("INSERT INTO courses(id,slug,title,status,access_type,created_at,updated_at) VALUES(?,?,?,'published','paid',?,?)")
        .run(sample.id, sample.id, sample.title, now, now);
      const entry = await grantEnrollment(db, userId, sample.id, 'admin', null, 'admin', null, null,
        { startsAt: sample.enrolledAt, expiresAt: sample.expiresAt });
      sqlite.prepare('UPDATE enrollments SET status=?,enrolled_at=? WHERE id=?').run(sample.status, sample.enrolledAt, entry.id);
    }
    const attention = await (await request('/admin/lms/learning?q=learner&state=attention')).text();
    assert.match(attention, /value=attention selected/);
    const table = attention.match(/<tbody>([\s\S]*?)<\/tbody>/)?.[1] ?? '';
    assert.match(table, /정체 강의/);
    assert.match(table, /임박 강의/);
    assert.doesNotMatch(table, /보고서 강의|수료 강의|만료 강의|취소 강의/);
    const finished = await (await request('/admin/lms/learning.csv?q=learner&state=finished')).text();
    assert.match(finished, /수료 강의/);
    assert.match(finished, /만료 강의/);
    assert.match(finished, /취소 강의/);
    assert.doesNotMatch(finished, /보고서 강의|정체 강의|임박 강의/);
    assert.ok(enrollment.id.length>0);
  }finally{close();}
});

test('required quiz blocks course completion and learner answer keys are withheld until submission',async()=>{
  const {db,sqlite,close}=memoryD1();
  try{
    sqlite.exec(`INSERT INTO users(id,email,name,status,created_at,updated_at,email_verified_at) VALUES('${userId}','learner@example.test','학습자','active',1,1,1);
      INSERT INTO courses(id,slug,title,description,status,access_type,duration_days,created_at,updated_at) VALUES('course-a','assessment-course','확인 강의','설명','published','paid',NULL,1,1);
      INSERT INTO lessons(id,course_id,title,content,sort_order,status,is_required,is_preview,video_url,duration_seconds,created_at,updated_at) VALUES('lesson-a','course-a','확인 차시','내용',1,'published',1,0,'',0,1,1);
      INSERT INTO lesson_assessments(id,lesson_id,title,status,pass_percent,max_attempts,required_to_pass,created_at,updated_at) VALUES('assessment-a','lesson-a','확인 퀴즈','published',70,2,1,1,1);
      INSERT INTO lesson_assessment_questions(id,assessment_id,prompt,question_type,explanation,sort_order) VALUES('question-a','assessment-a','<strong>정답은?</strong>','single','<em>첫 선택지가 맞습니다.</em>',0);
      INSERT INTO lesson_assessment_options(id,question_id,option_text,is_correct,sort_order) VALUES('option-right','question-a','첫 선택지',1,0),('option-wrong','question-a','둘째 선택지',0,1);`);
    const enrollment=await grantEnrollment(db,userId,'course-a','admin',null,'admin',null);
    const before=await studentAssessment(db,'lesson-a',enrollment.id);
    assert.equal(before?.canSubmit,true);
    assert.equal(JSON.stringify(before).includes('isCorrect'),false);
    const lessonDone=await updateLessonProgress(db,userId,'course-a','lesson-a',true,0);
    assert.equal(lessonDone.status,200);
    assert.equal((lessonDone.body as {progress:number}).progress,50);
    assert.equal(sqlite.prepare('SELECT status FROM enrollments WHERE id=?').get(enrollment.id)!.status,'active');
    assert.equal(before?.questions[0].prompt,'정답은?');
    assert.equal(before?.questions[0].promptHtml,'<strong>정답은?</strong>');
    assert.doesNotMatch(JSON.stringify(before),/첫 선택지가 맞습니다\./);
    const wrong=await submitAssessmentAttempt(db,userId,'assessment-a',{ 'question-a':['option-wrong'] });
    assert.equal(wrong.status,201);
    assert.equal((wrong.body as {passed:boolean}).passed,false);
    const review=await studentAssessment(db,'lesson-a',enrollment.id);
    assert.equal((review?.latestAttempt?.review as Array<{correct:boolean}>)[0].correct,false);
    assert.equal(review?.latestAttempt?.review[0].explanationHtml,'<em>첫 선택지가 맞습니다.</em>');
    const right=await submitAssessmentAttempt(db,userId,'assessment-a',{ 'question-a':['option-right'] });
    assert.equal(right.status,201);
    assert.equal((right.body as {passed:boolean;completed:boolean}).passed,true);
    assert.equal((right.body as {completed:boolean}).completed,true);
    assert.equal(sqlite.prepare('SELECT status FROM enrollments WHERE id=?').get(enrollment.id)!.status,'completed');
    assert.equal((await submitAssessmentAttempt(db,userId,'assessment-a',{ 'question-a':['option-right'] })).status,409);
  }finally{close();}
});
