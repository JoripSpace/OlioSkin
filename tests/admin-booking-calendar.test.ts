import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSchedule, nextOperatingDate, readSchedule } from '../src/modules/shop/booking/schedule.ts';
import { monthDays, type BookingProduct, type BookingClosure } from '../src/modules/shop/booking/domain.ts';

const now = Date.parse('2026-12-28T21:00:00+09:00');
const product = {
  id:'class',slug:'class',name:'Test',description:'',price:1,compare_at_price:null,status:'active',image_key:null,
  tags_json:'[]',seo_title:'',seo_description:'',updated_at:0,deposit:1,duration_minutes:60,booking_mode:'session',
  session_times:'["14:00"]',capacity:6,capacity_group:'room',unit_label:'명',min_quantity:1,max_quantity:6,
  weekdays:64,starts_on:null,ends_on:null,min_notice_hours:24,book_ahead_days:56,extra_fields_json:'[]',
} satisfies BookingProduct;
const closed:BookingClosure = {id:'off',product_id:null,closed_on:'2027-01-02',session_time:null,note:''};

test('default picks a real session across month boundaries and respects closures and operating periods',()=>{
  const next = (products:BookingProduct[],off:BookingClosure[]=[])=>nextOperatingDate(products,'2026-12-28','2027-02-22',now,new Map([[closed.closed_on,off]]));
  assert.equal(next([product]),'2027-01-02');
  assert.equal(next([product],[closed]),'2027-01-09');
  assert.equal(next([{...product,starts_on:'2027-01-12'}]),'2027-01-16');
  assert.equal(next([{...product,weekdays:2}]),'2027-01-04');
  assert.equal(next([]),'2026-12-28');
});

test('selected dates distinguish non-operating weekdays, deadline, past sessions, closures and booking window',()=>{
  const label = (date:string,at=now,off:BookingClosure[]=[])=>buildSchedule([product],[date],date,at,new Map([[date,off]]),[])
    .groups.get('group:room')?.slots.get('14:00')?.label;
  assert.equal(label('2026-12-28'),'운영 요일 아님');
  assert.equal(label('2026-12-26'),'지난 날짜');
  assert.equal(label('2027-01-02',Date.parse('2027-01-01T14:00:00+09:00')),'예약 가능');
  assert.equal(label('2027-01-02',Date.parse('2027-01-01T14:01:00+09:00')),'예약 마감');
  assert.equal(label('2027-01-02',Date.parse('2027-01-02T15:00:00+09:00')),'지난 회차');
  assert.equal(label('2027-01-02',now,[closed]),'휴무');
  assert.equal(label('2027-02-27'),'예약 오픈 전');
});

test('seats shared between products are counted once but additional sessions are independent',()=>{
  const day='2027-01-02';
  const sibling={...product,id:'second',session_times:'["14:00","16:00"]'};
  const counts=[{product_id:product.id,capacity_group:'room',visit_date:day,session_time:'14:00',booked:6,orders:2}];
  const result=buildSchedule([product,sibling],monthDays('2027-01'),day,now,new Map(),counts);
  assert.equal(result.groups.size,1);
  assert.equal(result.groups.get('group:room')?.orderCounts.get('14:00'),2);
  assert.equal(result.groups.get('group:room')?.slots.get('14:00')?.label,'정원 마감');
  assert.equal(result.days[1].booked,6);
  assert.equal(result.days[1].remaining,6);
  assert.equal(result.days[1].state,'open');
});

test('a closure shifting the first operating day into February loads February occupancy', async () => {
  const ranges: string[] = [];
  const db = {
    prepare(sql: string) {
      return { bind(from: string) {
        return { async all() {
          if (sql.includes('booking_closures')) return {results:[{...closed,closed_on:'2027-01-30'}]};
          ranges.push(from);
          return {results: from==='2027-02-01' ? [{capacity_group:'room',product_id:'class',visit_date:'2027-02-06',session_time:'14:00',booked:3,orders:2}] : []};
        }};
      }};
    },
  } as unknown as D1Database;
  const schedule = await readSchedule(db,[product],{},Date.parse('2027-01-28T09:00:00+09:00'));
  assert.equal(schedule.selected,'2027-02-06');
  assert.equal(schedule.groups.get('group:room')?.orderCounts.get('14:00'),2);
  assert.deepEqual(ranges,['2027-01-01','2027-02-01']);
});
