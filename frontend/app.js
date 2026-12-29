const $=s=>document.querySelector(s)
function node(tag,text,cls){
 const el=document.createElement(tag)
 el.textContent=text
 if(cls)el.className=cls
 return el
}
function menu(open){
 $('#links').classList.toggle('show',open)
 $('#menu').setAttribute('aria-expanded',open)
 $('#menu').setAttribute('aria-label',open?'메뉴 닫기':'메뉴 열기')
 $('#menu').textContent=open?'×':'☰'
}
$('#menu').onclick=()=>menu(!$('#links').classList.contains('show'))
$('#links').onclick=()=>menu(false)
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})
const api='/api/cms/v1/'
const first=JSON.parse($('#first-load')?.textContent||'{}')
async function read(path){
 if(Object.hasOwn(first,path))return first[path]
 const res=await fetch(api+path)
 if(!res.ok)throw Error(path)
 return (await res.json()).data
}
const load=key=>read(key==='consultation'?'forms/consultation':'boards/'+key+'/posts?pageSize=24')
function unavailable(target){$(target).textContent='지금은 정보를 불러올 수 없습니다. 잠시 후 다시 확인해 주세요.'}
for(const list of document.querySelectorAll('[data-board]')){
 const key=list.dataset.board
 load(key).then(items=>{
  const photos=[...list.querySelectorAll('img')]
  list.replaceChildren()
  list.parentElement.hidden=!items.length
  items.forEach((item,index)=>{
   const box=node('article','')
   if(item.imageKey){
    const image=node('img','')
    image.src='/media/'+item.imageKey.split('/').map(encodeURIComponent).join('/')
    image.alt=item.imageAlt||item.title
    box.append(image)
   }else if(photos[index])box.append(photos[index])
   box.append(node('small',item.category))
   const fold=['cases','news'].includes(key)
   const contents=fold?node('details',''):box
   contents.append(node(fold?'summary':'h3',item.title),node('p',item.excerpt))
   if(fold)box.append(contents)
   list.append(box)
  })
 }).catch(()=>{list.parentElement.hidden=true})
}

load('consultation').then(data=>{
 if(data.state!=='open')throw Error()
 const form=$('#apply form')
 $('#notice').textContent=data.description
 for(const field of data.fields){
  const label=node('label',field.label)
  const el=node(field.type==='select'?'select':field.type==='textarea'?'textarea':'input','')
  if(field.type==='select'){
   el.add(new Option('선택해 주세요',''))
   field.options.forEach(value=>el.add(new Option(value,value)))
  }else if(el.tagName==='INPUT')el.type=field.type
  el.name=field.key
  el.required=field.required
  label.append(el)
  $('#fields').append(label)
 }
 $('#consent+span').textContent=data.consentText
 form.hidden=false
 let key=crypto.randomUUID()
 form.oninput=()=>{key=crypto.randomUUID();$('#result').textContent=''}
 form.onsubmit=async e=>{
  e.preventDefault()
  const btn=form.querySelector('button')
  btn.disabled=true
  $('#result').textContent='접수 중입니다.'
  try{
   const res=await fetch(api+'forms/consultation/submissions',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({version:data.version,consent:$('#consent').checked,values:Object.fromEntries(new FormData(form))})})
   if(!res.ok||!(await res.json()).ok)throw Error()
   form.reset()
   key=crypto.randomUUID()
   $('#result').textContent='구독 신청이 접수되었습니다.'
  }catch{$('#result').textContent='접수 여부를 확인하지 못했습니다. 입력 내용을 확인하고 다시 시도해 주세요.'}
  finally{btn.disabled=false}
 }
}).catch(()=>$('#notice').textContent='지금은 구독 신청을 받지 않습니다.')

const demo=false
const money=n=>n.toLocaleString('ko-KR')+'원'
const bag=new Map()
let products=[]
const bagDialog=$('#bag')
function drawCart(){
 const lines=$('#lines')
 lines.replaceChildren()
 let total=0,count=0
 for(const [id,qty] of bag){
  const p=products.find(p=>p.id===id)
  const row=node('div','','line')
  row.append(node('strong',p.name),node('span',money(p.price*qty)))
  for(const change of [-1,1]){
   const b=node('button',change>0?'+':'−')
   b.ariaLabel=p.name+(change>0?' 수량 늘리기':' 수량 줄이기')
   b.onclick=()=>{if(qty+change>Math.min(10,p.availableQuantity))return;qty+change?bag.set(id,qty+change):bag.delete(id);drawCart()}
   row.append(b)
   if(change<0)row.append(node('span',qty))
  }
  count+=qty
  total+=qty*p.price
  lines.append(row)
 }
 $('#feedback').textContent=''
 $('#total').textContent=count?'상품 합계 '+money(total):'장바구니가 비었습니다.'
 $('#cart').textContent=$('#cartMobile').textContent='장바구니 ('+count+')'
 $('#checkout').disabled=!count
}
if(demo){
 for(const el of [$('#cart'),$('#cartMobile')])el.onclick=e=>{e.preventDefault();drawCart();bagDialog.showModal()}
 $('#close').onclick=()=>bagDialog.close()
 $('#checkout').onclick=async()=>{
  $('#checkout').disabled=true
  try{
   const res=await fetch('/api/preview/order',{method:'POST',headers:{'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify({items:[...bag].map(([productId,quantity])=>({productId,quantity}))})})
   if(!res.ok||!(await res.json()).ok)throw Error()
   bag.clear();drawCart()
   $('#feedback').textContent='주문이 접수됐습니다. 결제와 배송은 진행되지 않습니다.'
  }catch{$('#feedback').textContent='주문할 수 없습니다. 재고와 수량을 확인해 주세요.';$('#checkout').disabled=false}
 }
}
const categories=[['스킨케어',['toner','serum','cream']],['클렌징',['cleanser','cleansing-oil']],['선케어',['sun-fluid']],['바디·핸드',['hand-cream','body-lotion','lip-balm']],['세트',['daily-set']]]
const group=p=>(categories.find(([,slugs])=>slugs.includes(p.slug))||['기타'])[0]
const bestSlugs=['serum','cream','cleanser','toner','cleansing-oil','sun-fluid','hand-cream']
const setParts={'daily-set':['toner','serum','cream']}
const off=p=>p.compareAtPrice>p.price?Math.floor((1-p.price/p.compareAtPrice)*100):0
function photo(p){
 const pics=[...$('#photos').content.children]
 const pic=(pics.find(img=>img.dataset.slug===p.slug)||pics[0]).cloneNode()
 if(p.imageKey)pic.src='/media/'+p.imageKey.split('/').map(encodeURIComponent).join('/')
 pic.alt=p.name
 pic.loading='lazy'
 return pic
}
function priceTag(p){
 const price=node('div','','price')
 if(off(p))price.append(node('em',off(p)+'%'))
 price.append(node('strong',money(p.price)))
 if(off(p)){const was=node('s',money(p.compareAtPrice));was.ariaLabel='정가 '+money(p.compareAtPrice);price.append(was)}
 return price
}
function buyButton(p){
 const btn=node('button',p.availableQuantity?'장바구니 담기 ＋':'품절','cta')
 btn.disabled=!p.availableQuantity
 if(demo){
  btn.onclick=()=>{bag.set(p.id,Math.min(p.availableQuantity,10,(bag.get(p.id)||0)+1));drawCart();bagDialog.showModal()}
  return btn
 }
 const f=node('form','')
 f.action='/cart/items';f.method='post'
 for(const [name,value] of Object.entries({productId:p.id,quantity:'1'})){
  const input=node('input','');input.name=name;input.type='hidden';input.value=value;f.append(input)
 }
 f.append(btn)
 return f
}
function card(p){
 const box=node('article','')
 box.append(photo(p),node('small',group(p)),node('h3',p.name),node('p',p.description.replace(/<[^>]+>/g,'')),priceTag(p),buyButton(p))
 return box
}
function showBest(){
 const list=$('#best')
 const best=bestSlugs.map(slug=>products.find(p=>p.slug===slug)).filter(Boolean)
 list.replaceChildren(...(best.length?best:products).map(card))
 const step=dir=>{
  const item=list.firstElementChild
  const gap=parseFloat(getComputedStyle(list).columnGap)||0
  list.scrollBy({left:dir*(item?item.offsetWidth+gap:list.clientWidth),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})
 }
 const sync=()=>{
  $('#prev').disabled=list.scrollLeft<=2
  $('#next').disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-2
 }
 $('#prev').onclick=()=>step(-1)
 $('#next').onclick=()=>step(1)
 list.addEventListener('scroll',sync,{passive:true})
 addEventListener('resize',sync)
 sync()
}
function showSet(){
 const set=products.find(p=>setParts[p.slug])
 const parts=set&&setParts[set.slug].map(slug=>products.find(p=>p.slug===slug)).filter(Boolean)
 if(!set||!parts.length)return
 const media=$('#setMedia'),info=$('#setInfo')
 media.replaceChildren(photo(set))
 const list=node('ul','')
 for(const p of parts){
  const li=node('li','')
  const pic=photo(p);pic.alt=''
  li.append(pic,node('span',p.name),node('span',money(p.price)))
  list.append(li)
 }
 info.replaceChildren(node('small','Set'),node('h2',set.name),node('p',set.description.replace(/<[^>]+>/g,'')),list,priceTag(set),buyButton(set))
 $('#set').hidden=false
}
function showPromo(){
 const sale=products.filter(off)
 if(!sale.length)return
 $('#promo').textContent='지금 할인 중 · '+sale.map(p=>p.name+' '+off(p)+'%').join(' · ')+' →'
 $('#promo').hidden=false
}
function showGrid(){
 const keys=['전체',...categories.map(([key])=>key).filter(key=>products.some(p=>group(p)===key))]
 if(products.some(p=>group(p)==='기타'))keys.push('기타')
 for(const key of keys){
  const filter=node('button',key)
  $('#filters').append(filter)
  filter.onclick=()=>{
   for(const b of $('#filters').children)b.setAttribute('aria-pressed',b===filter)
   $('#products').replaceChildren(...products.filter(p=>key==='전체'||group(p)===key).map(card))
  }
 }
 $('#filters').firstChild.click()
}
async function showStore(){
 products=await read('products')
 showBest()
 showSet()
 showPromo()
 showGrid()
}
showStore().catch(()=>{unavailable('#products');$('#shop').hidden=true})
