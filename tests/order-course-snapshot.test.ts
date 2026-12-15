import test from 'node:test';
import assert from 'node:assert/strict';
import { memoryD1 } from './support/sqlite.ts';
import { grantCourseEnrollmentsForOrder } from '../src/modules/lms/service.ts';

test('payment grants the course and duration recorded at checkout', async () => {
  const { db, sqlite, close } = memoryD1();
  try {
    sqlite.exec(`INSERT INTO users(id,email,name,created_at,updated_at) VALUES('u','u@example.test','U',1,1);
      INSERT INTO products(id,slug,name,price,created_at,updated_at) VALUES('p','p','P',100,1,1);
      INSERT INTO courses(id,slug,title,duration_days,created_at,updated_at) VALUES('old','old','Old',90,1,1),('new','new','New',10,1,1);
      INSERT INTO course_products(course_id,product_id,created_at) VALUES('new','p',1);
      INSERT INTO orders(id,order_number,user_id,total_amount,status,workflow_status,created_at,updated_at) VALUES('o','order','u',100,'paid','paid',1,1);
      INSERT INTO payments(id,order_id,provider,status,amount,paid_at,created_at,updated_at) VALUES('pay','o','manual','paid',100,1,1,1);
      INSERT INTO order_items(id,order_id,product_id,product_name,unit_price,quantity,course_snapshot_recorded) VALUES('i','o','p','P',100,1,1);
      INSERT INTO order_item_course_snapshots(order_item_id,course_id,duration_days,provenance) VALUES('i','old',30,'checkout');`);
    await grantCourseEnrollmentsForOrder(db,'o','event');
    const row=sqlite.prepare('SELECT course_id,starts_at,expires_at FROM enrollments').get() as {course_id:string;starts_at:number;expires_at:number};
    assert.equal(row.course_id,'old');
    assert.equal(row.expires_at-row.starts_at,30*86400000);
  } finally { close(); }
});
