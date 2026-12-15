import { randomHex } from '../../security.ts';
import { integerValue } from '../../lib/validation.ts';
import { categoryIdsExist } from '../shop/categories.ts';

// One status controls both visibility and sales; ended courses stay open to learners who already enrolled.
export const courseStatusLabels = {draft:'판매 준비',published:'판매 중',archived:'판매 종료'} as const;
export type CourseStatus = keyof typeof courseStatusLabels;
// A course's own sale product follows the course status.
export const courseProductStatus: Record<CourseStatus,'draft'|'active'|'archived'> = {draft:'draft',published:'active',archived:'archived'};
export const courseFreeConfirm = '판매 가격이 없어 무료 강의로 공개됩니다.';

/** A pass cannot sell a course that is off sale, so active passes that include it go back to draft. */
export function passesFollowCourse(db:D1Database,courseId:string,status:string){
  if(status==='published')return [];
  return [db.prepare(`UPDATE products SET status='draft',updated_at=? WHERE status='active' AND id IN (
    SELECT cp.product_id FROM course_products cp JOIN product_vod_details v ON v.product_id=cp.product_id AND v.is_pass=1 WHERE cp.course_id=?)`).bind(Date.now(),courseId)];
}

type CourseSale={title:string;description:string;imageKey:string;productId:string;accessType:string;status:string};
type CourseSalePlan={error?:string;productId?:string;accessType?:'free'|'paid';needsShop?:boolean;statements?:D1PreparedStatement[]};

/** An empty or zero sale price makes the course free unless it is sold through a course pass. */
export function salePriceValue(value:unknown){
  if(value===undefined)return undefined;
  if(value===null||String(value).trim()==='')return null;
  const price=integerValue(value,0,1_000_000_000);
  return price===null?Number.NaN:price||null;
}

export async function courseSalePlan(db:D1Database,input:CourseSale,data:Record<string,unknown>,courseId=''):Promise<CourseSalePlan>{
  const statements:D1PreparedStatement[]=[];
  const categoryIds = data.category_ids;
  if (categoryIds !== undefined && (!Array.isArray(categoryIds) || categoryIds.length > 50
    || categoryIds.some(id => typeof id !== 'string' || id.length > 64)
    || !await categoryIdsExist(db,categoryIds,'vod'))) return {error:'선택한 카테고리를 다시 확인해 주세요.'};
  const price=salePriceValue(data.sale_price);
  if(Number.isNaN(price))return {error:'판매 가격을 다시 확인해 주세요.'};
  const productStatus=courseProductStatus[input.status as CourseStatus]??'draft';
  const linked=input.productId?await db.prepare("SELECT id,COALESCE((SELECT is_pass FROM product_vod_details WHERE product_id=products.id),0) AS is_pass FROM products WHERE id=? AND catalog_type!='physical'").bind(input.productId).first<{id:string;is_pass:number}>():null;
  if(input.productId&&!linked)return {error:'배송 없는 판매 상품을 선택해 주세요.'};
  const pass=Boolean(linked?.is_pass);
  const own=linked&&!pass?linked.id:'';
  // Without a sale price field the request keeps the current sale setup and only follows the status.
  if(price===undefined){
    if(input.accessType==='paid'&&!linked)return {error:'유료 강의는 판매 가격을 입력해 주세요.'};
    if(own)statements.push(db.prepare('UPDATE products SET status=?,updated_at=? WHERE id=?').bind(productStatus,Date.now(),own));
    return {productId:input.productId,accessType:input.accessType==='paid'?'paid':'free',statements,...categoryPlan(db,own,categoryIds,statements)};
  }
  if(price===null){
    if(own){
      // Keep the product for order history, but stop selling it and detach it from the course.
      statements.push(db.prepare("UPDATE products SET status='archived',updated_at=? WHERE id=?").bind(Date.now(),own));
      if(courseId)statements.push(db.prepare('DELETE FROM course_products WHERE course_id=? AND product_id=?').bind(courseId,own));
    }
    // A course included in any pass stays paid and is sold only through the pass.
    const inPass=pass||Boolean(courseId&&await db.prepare(`SELECT 1 FROM course_products cp JOIN product_vod_details v ON v.product_id=cp.product_id AND v.is_pass=1 WHERE cp.course_id=?`).bind(courseId).first());
    return {productId:'',accessType:inPass?'paid':'free',statements};
  }
  if(pass)return {error:'수강권의 판매 조건은 수강권 편집에서 변경해 주세요.'};
  let productId=own;
  const now=Date.now();
  if(productId){
    statements.push(db.prepare('UPDATE products SET price=?,status=?,updated_at=? WHERE id=?').bind(price,productStatus,now,productId));
  }else{
    productId=randomHex(16);
    statements.push(db.prepare(`INSERT INTO products(id,slug,name,description,price,stock_quantity,status,image_key,catalog_type,created_at,updated_at) VALUES(?,?,?,?,?,0,?,?,'vod',?,?)`).bind(productId,'vod-'+productId,input.title,input.description,price,productStatus,input.imageKey||null,now,now));
    statements.push(db.prepare("UPDATE products SET catalog_type='vod' WHERE id=?").bind(productId));
  }
  categoryPlan(db,productId,categoryIds,statements);
  return {productId,accessType:'paid',needsShop:true,statements};
}

function categoryPlan(db:D1Database,productId:string,categoryIds:unknown,statements:D1PreparedStatement[]){
  if (!productId || !Array.isArray(categoryIds)) return {};
  const now=Date.now();
  statements.push(db.prepare('DELETE FROM product_category_assignments WHERE product_id=?').bind(productId));
  statements.push(...categoryIds.map((id,index)=>db.prepare(`INSERT INTO product_category_assignments
    (product_id,category_id,is_primary,created_at) VALUES(?,?,?,?)`).bind(productId,id,index===0?1:0,now)));
  return {needsShop:true};
}
