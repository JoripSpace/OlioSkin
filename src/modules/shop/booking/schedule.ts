import { addDays, bookingDayRestriction, dayAvailability, isDate, isMonth, kstDate, monthDays, sessionTimes, slotStartsAt,
  type BookingClosure, type BookingProduct, type SlotAvailability } from './domain.ts';
import { holdingSql } from './sql.ts';

type ScheduleSlot = SlotAvailability & { label: string; operating: boolean };
type Group = {
  titles: string[]; unit: string; enabled: boolean; slots: Map<string,ScheduleSlot>; productId: string; orderCounts: Map<string,number>;
};
type Occupancy = { product_id:string; capacity_group:string; visit_date:string; session_time:string; booked:number; orders:number };
const groupKey = (p: {capacity_group:string},id:string) => p.capacity_group ? 'group:'+p.capacity_group : 'id:'+id;
const rank = {open:0,full:1,closed:2,unavailable:3};
const labels = {open:'예약 가능',full:'정원 마감',closed:'휴무'};

function describeSlot(slot: SlotAvailability, product: BookingProduct, date:string, today:string, now:number, closures:BookingClosure[]):ScheduleSlot {
  if (slot.state !== 'unavailable') return {...slot,label:labels[slot.state],operating:slot.state!=='closed'};
  const restriction = bookingDayRestriction(product,date,today);
  const closed = closures.some(row=>(!row.product_id || row.product_id===product.id) && (!row.session_time || row.session_time===slot.time));
  const label = closed ? '휴무' : restriction || (slotStartsAt(date,slot.time)<now ? '지난 회차' : '예약 마감');
  return {...slot,label,operating:!closed && (!restriction || restriction==='지난 날짜')};
}

export function nextOperatingDate(products: BookingProduct[], start: string, last: string, now:number, closures:Map<string,BookingClosure[]>) {
  // A full session is still an operating day. Do not skip it in the admin.
  const today = kstDate(now);
  const candidates = products.filter(p=>p.status==='active' && p.weekdays && (!p.ends_on || p.ends_on>=start))
    .map(p=>({p,times:sessionTimes(p)}));
  if (!candidates.length) return start;
  for (let day=start;day<=last;day=addDays(day,1)) {
    const off=closures.get(day) || [];
    for (const {p,times} of candidates) {
      if (bookingDayRestriction(p,day)) continue;
      if (times.some(time=>(day!==today || !time || slotStartsAt(day,time)>=now) &&
        !off.some(row=>(!row.product_id || row.product_id===p.id) && (!row.session_time || row.session_time===time)))) return day;
    }
  }
  return start;
}

export function buildSchedule(products:BookingProduct[], dates:string[], selected:string, now:number, closures:Map<string,BookingClosure[]>, counts:Occupancy[]) {
  const today=kstDate(now);
  const byGroup=new Map<string,Map<string,number>>();
  const orderCounts = new Map<string,Map<string,number>>();
  for (const row of counts) {
    const key=groupKey(row,row.product_id);
    const slots=byGroup.get(key) ?? new Map<string,number>();
    const slotKey=row.visit_date+' '+row.session_time;
    slots.set(slotKey,(slots.get(slotKey) ?? 0)+Number(row.booked));
    byGroup.set(key,slots);
    if (row.visit_date===selected) {
      const totals=orderCounts.get(key) ?? new Map<string,number>();
      totals.set(row.session_time,Number(row.orders));
      orderCounts.set(key,totals);
    }
  }
  const groups=new Map<string,Group>();
  const empty=new Map<string,number>();
  const days=dates.map(date=>{
    const dayGroups=new Map<string,Group>();
    const off=closures.get(date) || [];
    for (const product of products) {
      const key=groupKey(product,product.id);
      const day=dayAvailability(product,date,byGroup.get(key) ?? empty,off,now);
      let group=dayGroups.get(key);
      if (!group) {
        group={titles:[],unit:product.unit_label,enabled:false,slots:new Map(),productId:product.id,orderCounts:orderCounts.get(key) ?? empty};
        dayGroups.set(key,group);
      }
      group.titles.push(product.name);
      group.enabled ||= product.status==='active';
      for (const raw of day.slots) {
        const slot=describeSlot(raw,product,date,today,now,off);
        const previous=group.slots.get(slot.time);
        // Pool shared seats once per time and keep the most available product.
        if (!previous || rank[slot.state]<rank[previous.state] ||
          (rank[slot.state]===rank[previous.state] && slot.operating && !previous.operating)) group.slots.set(slot.time,slot);
      }
    }
    let booked=0,remaining=0;
    const units=new Set<string>();
    const slots:ScheduleSlot[]=[];
    for (const [key,group] of dayGroups) {
      if (date===selected) groups.set(key,group);
      for (const slot of group.slots.values()) {
        slots.push(slot);
        booked+=slot.booked;
        if (slot.state==='open') remaining+=slot.remaining;
        if (slot.booked || slot.state==='open') units.add(group.unit);
      }
    }
    const state:'open'|'full'|'closed'|'ended'|'early'|'off'=slots.some(s=>s.state==='open')?'open':slots.some(s=>s.state==='full')?'full'
      :slots.some(s=>s.operating)?'ended':slots.some(s=>s.label==='휴무')?'closed'
      :slots.some(s=>s.label==='예약 오픈 전')?'early':'off';
    return {date,booked,remaining,state,unit:units.size===1?[...units][0]:'',mixed:units.size>1};
  });
  return {today,selected,days,groups};
}

export async function readSchedule(db:D1Database, products:BookingProduct[], query:{date?:string;month?:string}, now=Date.now()) {
  const today=kstDate(now);
  const date=isDate(query.date) ? query.date : '';
  const month=date.slice(0,7) || (isMonth(query.month) ? query.month : '');
  const requested=month ? monthDays(month) : [];
  const from=requested[0] || today.slice(0,7)+'-01';
  const horizon=addDays(today,Math.max(0,...products.map(p=>p.book_ahead_days)));
  const to=requested.at(-1) || monthDays(horizon.slice(0,7)).at(-1)!;
  // Group shared capacity before counting so one order with several items counts once.
  const occupancy=(dates:string[])=>db.prepare(`SELECT MIN(b.product_id) product_id,d.capacity_group,b.visit_date,b.session_time,
      SUM(b.quantity) booked,COUNT(DISTINCT b.order_id) orders
    FROM order_item_bookings b JOIN orders o ON o.id=b.order_id JOIN product_booking_details d ON d.product_id=b.product_id
    WHERE b.visit_date BETWEEN ? AND ? AND ${holdingSql}
    GROUP BY d.capacity_group,CASE WHEN d.capacity_group='' THEN b.product_id END,b.visit_date,b.session_time`)
    .bind(dates[0],dates.at(-1)!,now).all<Occupancy>();
  // A closure may move the next operating day into another month. In that
  // case only, re-read occupancy for that month. Never scan the full horizon.
  const predicted = month || nextOperatingDate(products,today,horizon,now,new Map()).slice(0,7);
  const [closed, predictedCounts] = await Promise.all([
    db.prepare('SELECT product_id,closed_on,session_time FROM booking_closures WHERE closed_on BETWEEN ? AND ?')
      .bind(from,to).all<BookingClosure>(),
    occupancy(monthDays(predicted)),
  ]);
  const closures=new Map<string,BookingClosure[]>();
  for (const row of closed.results) {
    const list=closures.get(row.closed_on) ?? [];
    list.push(row);
    closures.set(row.closed_on,list);
  }
  const selected=date || nextOperatingDate(products,month?from:today,month?to:horizon,now,closures);
  const dates=monthDays(selected.slice(0,7));
  const counts = selected.startsWith(predicted) ? predictedCounts : await occupancy(dates);
  return buildSchedule(products,dates,selected,now,closures,counts.results);
}
export type Schedule = Awaited<ReturnType<typeof readSchedule>>;
