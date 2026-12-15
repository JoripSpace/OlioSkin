import {DatabaseSync} from 'node:sqlite'
import fs from 'node:fs'
const db=new DatabaseSync(':memory:')
for(const file of fs.readdirSync('migrations').sort()){try{db.exec(fs.readFileSync('migrations/'+file,'utf8'))}catch(e){console.log(file);throw e}}
for(const t of ['boards','posts','forms'])console.log(t,db.prepare('pragma table_info('+t+')').all().filter(x=>x.notnull&&!x.dflt_value||x.pk).map(x=>x.name))
console.log(db.prepare('select slug from boards').all())
for(const q of ["select * from forms where slug='consultation'","select count(*) from form_submissions where form_id='consultation' and status!='cancelled'","select * from form_submissions where form_id='consultation' and status='received' order by created_at desc,id limit 20"])console.log(db.prepare('EXPLAIN QUERY PLAN '+q).all().map(x=>x.detail))
console.log(db.prepare("EXPLAIN QUERY PLAN SELECT * FROM posts WHERE board='events' AND deleted_at IS NULL AND approval_status='approved' AND ((status='published' AND (published_at IS NULL OR published_at<=1)) OR (status='scheduled' AND scheduled_at<=1)) AND visibility='public' ORDER BY display_order,id LIMIT 20").all())
