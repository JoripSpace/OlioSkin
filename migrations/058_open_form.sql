-- 새로 설치한 사이트에서 신청 양식을 바로 받을 수 있게 연다.
-- 관리자 계정이 있는 사이트와 안내를 직접 쓴 양식은 바꾸지 않는다.
UPDATE forms SET enabled=1,description='고르신 소식을 이메일로 보내 드립니다.',consent_text='이메일과 고른 소식 종류를 뉴스레터 발송에 사용하는 데 동의합니다.',updated_at=unixepoch()*1000
WHERE id='consultation' AND enabled=0 AND description='' AND consent_text='' AND NOT EXISTS(SELECT 1 FROM users);
