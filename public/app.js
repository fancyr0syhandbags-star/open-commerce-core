'use strict';
(()=>{
const app=document.querySelector('#app'), modal=document.querySelector('#modal'), toast=document.querySelector('#toast');
const demo=window.OC_DEMO===true;
const iconPaths={
 logo:'<path d="M4 12a8 8 0 1 1 8 8M12 4a8 8 0 1 1-8 8"/><circle cx="12" cy="12" r="3"/>',
 overview:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
 products:'<path d="m3 7 9-4 9 4-9 5-9-5Zm0 0v10l9 4 9-4V7M12 12v9"/>',
 orders:'<rect x="6" y="4" width="15" height="17" rx="2"/><path d="M3 7v12M10 9h7m-7 4h7m-7 4h4"/>',
 customers:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6m4 11v-3a6 6 0 0 0-4-5"/>',
 inventory:'<path d="M3 4h18v16H3zM3 9h18M9 4V9m6 4h6m-18 0h6m0 4h6"/>',
 settings:'<path d="m12 3 2 3 3-.5 2 2-.5 3 3 2-3 2 .5 3-2 2-3-.5-2 3-2-3-3 .5-2-2 .5-3-3-2 3-2L5 7.5l2-2 3 .5z"/><circle cx="12" cy="12" r="3"/>',
 search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 right:'<path d="m9 6 6 6-6 6"/>',
 logout:'<path d="M10 4H4v16h6M8 12h13m-4-4 4 4-4 4"/>',
 menu:'<path d="M4 6h16M4 12h16M4 18h16"/>',
 close:'<path d="m6 6 12 12M6 18 18 6"/>',
 credit:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 9h18M7 14h4"/>',
 truck:'<path d="M3 5h12v12H3zm12 5h4l2 4v3h-6"/><circle cx="7" cy="19" r="2"/><circle cx="18" cy="19" r="2"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
 trend:'<path d="m3 17 6-6 4 4 8-9m-5 0h5v5"/>',
 info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.1"/>',
 edit:'<path d="m5 19 4-1 11-11-4-4L5 14zM14 5l4 4"/>',
 check:'<path d="m5 12 5 5 9-10"/>',
 archive:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M3 5h18M9 10h6"/>'
};
const icon=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+(iconPaths[n]||'')+'</svg>';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bool=v=>v===true||v===1;
const nav=[['overview','營運總覽','overview','OPERATIONS'],['orders','訂單','orders','ORDERS'],['products','商品','products','CATALOGUE'],['customers','顧客','customers','CUSTOMERS'],['inventory','庫存','inventory','INVENTORY'],['settings','店鋪設定','settings','SETTINGS']];
const statuses={processing:['處理中','blue'],completed:['已完成','good'],cancelled:['已取消','bad'],pending:['待核實','warn'],paid:['已收款','good'],refunded:['已退款','bad'],unfulfilled:['未出貨','warn'],shipped:['已出貨','blue'],delivered:['已送達','good']};
const state={data:null,page:'overview',filter:'all',query:'',busy:false};
const currency=()=>state.data?.store?.currency||'HKD';
const decimals=()=>new Intl.NumberFormat('en',{style:'currency',currency:currency()}).resolvedOptions().maximumFractionDigits;
const factor=()=>10**decimals();
const money=(n,c=currency())=>new Intl.NumberFormat('en-HK',{style:'currency',currency:c,currencyDisplay:'narrowSymbol'}).format((n||0)/(10**new Intl.NumberFormat('en',{style:'currency',currency:c}).resolvedOptions().maximumFractionDigits));
const date=v=>{if(!v)return '—';let d=new Date(String(v).replace(' ','T')+(String(v).endsWith('Z')||String(v).includes('+')?'':'Z'));return Number.isNaN(+d)?esc(v):new Intl.DateTimeFormat('zh-HK',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(d)};
const badge=(v,label)=>{const s=statuses[v]||[label||v,''];return '<span class="badge '+esc(s[1])+'">'+esc(s[0])+'</span>'};
const badgeCustom=(label,type='')=>'<span class="badge '+esc(type)+'">'+esc(label)+'</span>';
const btn=(label,action,opts={})=>'<button type="button" class="btn '+(opts.primary?'primary ':opts.ghost?'ghost ':'')+(opts.small?'sm':'')+'" data-action="'+esc(action)+'" '+(opts.id!=null?'data-id="'+esc(opts.id)+'"':'')+(opts.filter?' data-filter="'+esc(opts.filter)+'"':'')+'>'+(opts.icon?icon(opts.icon):'')+esc(label)+'</button>';
const empty=(title,description='')=>'<div class="empty">'+icon('archive')+'<h3>'+esc(title)+'</h3><p>'+esc(description)+'</p></div>';
const rowLink=(label,action,id)=>'<button class="row-action" data-action="'+action+'" data-id="'+esc(id)+'">'+esc(label)+'</button>';
const panel=(title,subtitle,body,extra='')=>'<section class="panel"><div class="panel-head"><div><h2>'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':'')+'</div>'+extra+'</div>'+body+'</section>';
const header=(title,subtitle,action='')=>'<div class="page-head"><div><div class="eyebrow">'+esc(nav.find(x=>x[0]===state.page)?.[3]||'COMMERCE')+' / STUDIO</div><h1>'+esc(title)+'</h1><p>'+esc(subtitle)+'</p></div>'+action+'</div>';
const table=(head,rows,none='未有紀錄')=>'<div class="table-wrap"><table><thead><tr>'+head.map(v=>'<th'+(v.startsWith('#')?' class="num"':'')+'>'+esc(v.replace(/^#/,''))+'</th>').join('')+'</tr></thead><tbody>'+(rows.length?rows.join(''):'<tr><td colspan="'+head.length+'">'+empty(none,'新增或選擇其他篩選條件。')+'</td></tr>')+'</tbody></table></div>';
const field=(label,name,type='text',value='',extra='')=>'<label class="field"><span>'+esc(label)+'</span><input name="'+esc(name)+'" type="'+esc(type)+'" value="'+esc(value)+'" '+extra+'></label>';
const select=(label,name,options,current)=>'<label class="field"><span>'+esc(label)+'</span><select name="'+esc(name)+'">'+options.map(([key,text])=>'<option value="'+esc(key)+'"'+(String(current)===String(key)?' selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
const check=(label,name,checked,detail='')=>'<label class="checkbox"><input type="checkbox" name="'+esc(name)+'" '+(checked?'checked':'')+'><span>'+esc(label)+(detail?'<small>'+esc(detail)+'</small>':'')+'</span></label>';
const statusesOptions=arr=>arr.map(v=>[v,statuses[v][0]]);
let toastTimer;
function notify(msg,isError=false){clearTimeout(toastTimer);toast.textContent=msg;toast.className='toast show'+(isError?' error':'');toastTimer=setTimeout(()=>toast.className='toast',3200);}
const newDate=days=>{let d=new Date();d.setDate(d.getDate()+days);return d.toISOString()};
const seed=()=>({
 store:{name:'Studio Sample',slug:'sample-studio',currency:'HKD'},user:{email:'owner@example.invalid',role:'owner'},
 products:[
 {id:1,sku:'SKU-1001',name:'Canvas tote',category:'配件',price:42900,stock:18,preorder:0,active:1,description:'Synthetic sample item',created_at:newDate(-8)},
 {id:2,sku:'SKU-1002',name:'Ceramic cup',category:'家居',price:18900,stock:3,preorder:0,active:1,description:'Synthetic sample item',created_at:newDate(-6)},
 {id:3,sku:'SKU-1003',name:'Linen pouch',category:'配件',price:24900,stock:0,preorder:1,active:1,description:'Synthetic sample item',created_at:newDate(-6)},
 {id:4,sku:'SKU-1004',name:'Studio candle',category:'家居',price:32000,stock:12,preorder:0,active:1,description:'Synthetic sample item',created_at:newDate(-4)},
 {id:5,sku:'SKU-1005',name:'Desk organiser',category:'文具',price:28800,stock:4,preorder:0,active:1,description:'Synthetic sample item',created_at:newDate(-3)},
 {id:6,sku:'SKU-1006',name:'Weekly journal',category:'文具',price:15900,stock:9,preorder:0,active:0,description:'Synthetic sample item',created_at:newDate(-2)}],
 customers:[{id:1,name:'Sample Customer A',email:'customer-a@example.invalid',created_at:newDate(-10)},{id:2,name:'Sample Customer B',email:'customer-b@example.invalid',created_at:newDate(-6)},{id:3,name:'Sample Customer C',email:'customer-c@example.invalid',created_at:newDate(-2)},{id:4,name:'Sample Customer D',email:'customer-d@example.invalid',created_at:newDate(-1)}],
 orders:[
 {id:1,number:'OC-DEMO01',customer_id:1,customer:'Sample Customer A',status:'completed',payment:'paid',shipment:'delivered',total:85800,currency:'HKD',created_at:newDate(-6),items:[{product_id:1,sku:'SKU-1001',name:'Canvas tote',qty:2,price:42900,reserved:2}]},
 {id:2,number:'OC-DEMO02',customer_id:2,customer:'Sample Customer B',status:'processing',payment:'paid',shipment:'shipped',total:56700,currency:'HKD',created_at:newDate(-4),items:[{product_id:2,sku:'SKU-1002',name:'Ceramic cup',qty:3,price:18900,reserved:3}]},
 {id:3,number:'OC-DEMO03',customer_id:3,customer:'Sample Customer C',status:'processing',payment:'paid',shipment:'unfulfilled',total:60800,currency:'HKD',created_at:newDate(-2),items:[{product_id:4,sku:'SKU-1004',name:'Studio candle',qty:1,price:32000,reserved:1},{product_id:5,sku:'SKU-1005',name:'Desk organiser',qty:1,price:28800,reserved:1}]},
 {id:4,number:'OC-DEMO04',customer_id:4,customer:'Sample Customer D',status:'processing',payment:'pending',shipment:'unfulfilled',total:49800,currency:'HKD',created_at:newDate(0),items:[{product_id:3,sku:'SKU-1003',name:'Linen pouch',qty:2,price:24900,reserved:0}]}],
 logs:[{action:'建立訂單',detail:'OC-DEMO04',created_at:newDate(0)},{action:'更新商品',detail:'SKU-1003',created_at:newDate(-1)}]
});
const demoKey='open-commerce-v1-synthetic';
let demoData=seed();
if(demo){try{const saved=localStorage.getItem(demoKey);if(saved){const o=JSON.parse(saved);if(o?.store?.slug==='sample-studio'&&Array.isArray(o.products)&&Array.isArray(o.customers)&&Array.isArray(o.orders))demoData=o}}catch{}}
function saveDemo(){try{localStorage.setItem(demoKey,JSON.stringify(demoData))}catch{}}
function demoAPI(path,body){
 if(path==='state')return structuredClone(demoData);
 const next=structuredClone(demoData), find=(key,id)=>{const v=next[key].find(x=>x.id===Number(id));if(!v)throw Error('找不到紀錄');return v};
 const nextId=key=>Math.max(0,...next[key].map(x=>x.id))+1;
 const must=(v,msg)=>{if(!v)throw Error(msg)};
 const log=(action,detail)=>next.logs.unshift({action,detail,created_at:new Date().toISOString()});
 let id;
 if(path==='products'){
  must(body.sku.trim()&&body.name.trim(),'請輸入商品資料');must(Number.isSafeInteger(body.price)&&body.price>=0&&Number.isSafeInteger(body.stock)&&body.stock>=0,'數值不正確');
  must(!next.products.some(p=>p.sku===body.sku&&p.id!==body.id),'商品貨號已存在');
  id=body.id||nextId('products');let p=body.id?find('products',id):{id,created_at:new Date().toISOString()};
  Object.assign(p,body,{id,active:Number(body.active),preorder:Number(body.preorder)});if(!body.id)next.products.unshift(p);log('商品儲存',p.sku);
 }else if(path==='customers'){
  must(body.name.trim()&&/^\S+@\S+\.\S+$/.test(body.email),'請輸入正確姓名及電郵');body.email=body.email.toLowerCase();must(!next.customers.some(c=>c.email===body.email&&c.id!==body.id),'電郵已存在');
  id=body.id||nextId('customers');let c=body.id?find('customers',id):{id,created_at:new Date().toISOString()};Object.assign(c,body,{id});if(!body.id)next.customers.unshift(c);for(const o of next.orders)if(o.customer_id===id)o.customer=c.name;log('顧客儲存',String(id));
 }else if(path==='orders'){
  const c=find('customers',body.customer_id);must(body.items.length,'請選擇商品');const groups=new Map();for(const item of body.items){must(Number.isInteger(item.qty)&&item.qty>0&&item.qty<=1000,'數量不正確');groups.set(item.product_id,(groups.get(item.product_id)||0)+item.qty)}
  const items=[];let total=0;for(const [pid,qty]of groups){const p=find('products',pid);must(p.active,'商品未上架');must(p.preorder||qty<=p.stock,'商品庫存不足');const reserved=Math.min(p.stock,qty);p.stock-=reserved;items.push({product_id:p.id,sku:p.sku,name:p.name,qty,price:p.price,reserved});total+=qty*p.price}
  id=nextId('orders');const number='OC-DEMO'+String(id).padStart(2,'0');next.orders.unshift({id,number,customer_id:c.id,customer:c.name,status:'processing',payment:'pending',shipment:'unfulfilled',total,currency:next.store.currency,items,created_at:new Date().toISOString()});log('建立訂單',number);
 }else if(path==='order-status'){
  let o=find('orders',body.id);must(o.shipment==='unfulfilled'||body.shipment!=='unfulfilled','已出貨訂單不可重設為未出貨');must(o.shipment!=='delivered'||body.shipment!=='shipped','已送達訂單不可重設為已出貨');must(o.payment!=='paid'||body.payment!=='pending','已收款訂單不可重設為待核實');must(o.status!=='cancelled'||body.status==='cancelled','已取消訂單不可重開');must(o.payment!=='refunded'||body.payment==='refunded','已退款訂單不可再確認付款');must(body.payment!=='refunded'||['paid','refunded'].includes(o.payment),'只可標記已收款訂單為退款');must(body.status!=='cancelled'||body.shipment==='unfulfilled'&&o.shipment==='unfulfilled','已出貨訂單不可直接取消');
  if(body.status==='cancelled'&&o.status!=='cancelled')for(const l of o.items)find('products',l.product_id).stock+=l.reserved;Object.assign(o,body);log('更新訂單',o.number);
 }else if(path==='settings'){must(body.name.trim(),'請輸入店鋪名稱');next.store.name=body.name;log('更新店鋪設定',body.name)}
 else throw Error('示範功能未支援');
 demoData=next;saveDemo();return {ok:true,id};
}
async function api(path,body){if(demo)return demoAPI(path,body);let r=await fetch('/api/'+path,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:{},body:body?JSON.stringify(body):undefined});let data=await r.json().catch(()=>({error:'服務未能回應'}));if(!r.ok){const err=new Error(data.error||'操作失敗');err.status=r.status;throw err}return data}
const brand=()=>'<div class="brand"><div class="brand-mark">'+icon('logo')+'</div><div><div class="brand-title">Open Commerce</div><div class="brand-caption">MERCHANT STUDIO</div></div></div>';
function login(error=''){app.innerHTML='<main class="login-wrap"><section class="login-card">'+brand()+'<h1>歡迎回來</h1><p>登入你嘅獨立店鋪管理工作室。</p><form id="login-form">'+field('店鋪識別碼','slug','text','','required maxlength="40" autocomplete="organization" placeholder="your-store"')+field('管理員電郵','email','email','','required autocomplete="username"')+field('密碼','password','password','','required autocomplete="current-password"')+'<div class="form-error" role="alert">'+esc(error)+'</div><button class="btn primary" type="submit">登入工作室 '+icon('right')+'</button></form><div class="small-note">未有店鋪？請由安裝者使用設定指令建立獨立帳戶。</div></section></main>'}
function go(page,filter='all'){state.page=page;state.filter=filter;state.query='';render();window.scrollTo(0,0)}
function render(){
 const d=state.data;if(!d)return login();const active=nav.find(x=>x[0]===state.page), count=d.orders.filter(o=>o.status==='processing').length;
 const sidebar=brand()+'<div class="storebox"><div class="store-avatar">'+esc(d.store.name.slice(0,1).toUpperCase())+'</div><div class="store-copy"><b>'+esc(d.store.name)+'</b><small>'+esc(d.store.slug)+'</small></div></div><div class="nav-label">營運管理</div>'+nav.slice(0,5).map(([p,t,i])=>'<button class="navitem '+(p===state.page?'active':'')+'" data-action="nav" data-id="'+p+'">'+icon(i)+esc(t)+(p==='orders'&&count?'<span class="count">'+count+'</span>':'')+'</button>').join('')+'<div class="nav-label">系統管理</div><button class="navitem '+(state.page==='settings'?'active':'')+'" data-action="nav" data-id="settings">'+icon('settings')+'店鋪設定</button><div class="sidebar-foot">'+(!demo?'<button class="navitem" data-action="logout">'+icon('logout')+'登出</button>':'')+'<div class="edition">CORE EDITION · V0.1.0</div></div>';
 const banners=demo?'<div class="demo-banner">'+icon('info')+'<span><b>互動示範模式</b> · 虛擬商戶及資料；修改只儲存在本瀏覽器，不會連接正式系統。</span>'+btn('重設示範','reset-demo',{small:true,ghost:true})+'</div>':'';
 app.innerHTML='<div class="shell"><aside class="sidebar">'+sidebar+'</aside><main class="main"><div class="topbar"><div class="breadcrumb"><button class="icon-btn mobile-menu" data-action="menu" aria-label="選單">'+icon('menu')+'</button><span>工作室</span>'+icon('right')+'<strong>'+esc(active[1])+'</strong></div><div class="top-actions"><button class="global-search" data-action="global-search" aria-label="全域搜尋">'+icon('search')+'<span>全域搜尋</span><kbd class="key">⌘ K</kbd></button><div class="user-dot" title="'+esc(d.user.email)+'">'+(d.user.role==='owner'?'O':'S')+'</div></div></div><div class="content">'+banners+'<div id="page">'+pageContent()+'</div></div></main></div>';
}
function pageContent(){switch(state.page){case 'overview':return overview();case 'orders':return ordersPage();case 'products':return productsPage(false);case 'inventory':return productsPage(true);case 'customers':return customersPage();case 'settings':return settingsPage();default:return overview()}}
const matches=(...v)=>v.join(' ').toLowerCase().includes(state.query.toLowerCase());
function tabs(options){return '<div class="filter" aria-label="篩選">'+options.map(([v,t])=>'<button class="'+(state.filter===v?'selected':'')+'" data-action="filter" data-id="'+esc(v)+'">'+esc(t)+'</button>').join('')+'</div>'}
function toolbar(placeholder,options=[]){return '<div class="toolbar"><label class="search-input">'+icon('search')+'<input id="page-search" placeholder="'+esc(placeholder)+'" value="'+esc(state.query)+'" aria-label="'+esc(placeholder)+'"></label>'+(options.length?tabs(options):'')+'</div>'}
function orderRows(rows){return rows.map(o=>'<tr><td>'+rowLink(o.number,'order-edit',o.id)+'<small>'+date(o.created_at)+'</small></td><td>'+esc(o.customer)+'</td><td>'+badge(o.status)+'</td><td>'+badge(o.payment)+'</td><td>'+badge(o.shipment)+'</td><td class="num"><b>'+esc(money(o.total,o.currency))+'</b></td><td>'+rowLink('查看','order-edit',o.id)+'</td></tr>')}
const orderTable=rows=>table(['訂單','顧客','訂單狀態','付款','物流','#總額',''],orderRows(rows),'未有訂單');
function overview(){
 const d=state.data,all=d.orders, paid=all.filter(o=>o.payment==='paid'&&o.status!=='cancelled'),pending=all.filter(o=>o.payment==='pending'&&o.status!=='cancelled'),ship=paid.filter(o=>o.shipment==='unfulfilled'),low=d.products.filter(p=>p.active&&p.stock<5),sales=paid.reduce((sum,o)=>sum+o.total,0);
 const metric=(label,value,meta,ico)=>'<article class="metric"><div class="metric-label">'+esc(label)+icon(ico)+'</div><div class="metric-num">'+esc(value)+'</div><div class="metric-meta">'+esc(meta)+'</div></article>';
 const chartDays=Array.from({length:7},(_,i)=>{let a=new Date();a.setHours(0,0,0,0);a.setDate(a.getDate()+i-6);let b=new Date(a);b.setDate(b.getDate()+1);return{i,a,amount:paid.filter(o=>{const v=new Date(o.created_at.replace(' ','T')+(o.created_at.endsWith('Z')?'':'Z'));return v>=a&&v<b}).reduce((s,o)=>s+o.total,0)}});
 const max=Math.max(1,...chartDays.map(x=>x.amount));const chart='<div class="panel-body"><div class="chart">'+chartDays.map(x=>'<div class="bar-col"><div class="bar-amount">'+(x.amount?esc(money(x.amount)):'—')+'</div><div class="bar-well"><meter min="0" max="'+max+'" value="'+x.amount+'" aria-label="'+esc(x.a.toLocaleDateString())+' '+esc(money(x.amount))+'"></meter></div><span>'+esc(new Intl.DateTimeFormat('en',{month:'numeric',day:'numeric'}).format(x.a))+'</span></div>').join('')+'</div><p class="small-note">已收款且未取消訂單 · 最近七日 · 不含退款</p></div>';
 const todo=(label,desc,num,ico,page,filter)=>'<button class="todo-item" data-action="jump" data-id="'+page+'" data-filter="'+filter+'"><span class="todo-ico">'+icon(ico)+'</span><span class="todo-copy"><b>'+esc(label)+'</b><small>'+esc(desc)+'</small></span><span class="todo-count">'+num+'</span>'+icon('right')+'</button>';
 return header('營運總覽','簡潔工作台，掌握店鋪今日需要處理的事項。',btn('建立訂單','order-new',{primary:true,icon:'plus'}))+'<div class="cards">'+metric('已收款訂單總額',money(sales),'未取消 · 不含已退款','trend')+metric('全部訂單',all.length,all.filter(o=>o.status==='processing').length+' 張處理中','orders')+metric('待核實付款',pending.length,'需要人工確認','credit')+metric('上架商品',d.products.filter(p=>p.active).length,low.length+' 款低庫存','products')+'</div><div class="section-grid">'+panel('收款趨勢','近期銷售概覽',chart,'<span class="label">7 日</span>')+panel('優先待辦','需要處理的工作','<div class="panel-body todo-list">'+todo('核實付款','待人工確認款項',pending.length,'credit','orders','pending')+todo('準備出貨','已付款但未出貨',ship.length,'truck','orders','to-ship')+todo('低庫存商品','可售數量少於 5',low.length,'inventory','inventory','low')+'</div>')+'</div>'+panel('最近訂單','即時反映訂單、付款與出貨狀態',orderTable(all.slice(0,5)),btn('所有訂單','jump',{id:'orders',small:true}));
}
function ordersPage(){
 let rows=state.data.orders.filter(o=>matches(o.number,o.customer,o.status,o.payment,o.shipment));
 if(state.filter==='to-ship')rows=rows.filter(o=>o.payment==='paid'&&o.shipment==='unfulfilled'&&o.status!=='cancelled');else if(state.filter!=='all')rows=rows.filter(o=>o.status===state.filter||o.payment===state.filter||o.shipment===state.filter);
 return header('訂單','獨立管理訂單、付款與物流狀態。',btn('建立訂單','order-new',{primary:true,icon:'plus'}))+'<section class="panel">'+toolbar('搜尋訂單或顧客',[['all','全部'],['processing','處理中'],['pending','待核實'],['to-ship','待出貨'],['completed','已完成'],['cancelled','取消']])+'<div id="table-results">'+orderTable(rows)+'<div class="table-foot">共 '+rows.length+' 筆訂單</div></div></section>';
}
function productsPage(inv){
 let rows=state.data.products.filter(p=>matches(p.name,p.sku,p.category));if(state.filter==='low')rows=rows.filter(p=>p.stock<5&&p.active);if(state.filter==='active')rows=rows.filter(p=>p.active);if(state.filter==='inactive')rows=rows.filter(p=>!p.active);if(state.filter==='preorder')rows=rows.filter(p=>p.preorder);
 const t=table(inv?['商品','貨號','類別','#可售庫存','預購設定','狀態','']:['商品','貨號','類別','#售價','#庫存','狀態',''],rows.map(p=>'<tr><td><div class="product-cell"><span class="product-glyph">'+icon('products')+'</span>'+rowLink(p.name,'product-edit',p.id)+'</div></td><td>'+esc(p.sku)+'</td><td>'+esc(p.category||'—')+'</td>'+(inv?'<td class="num">'+p.stock+'</td><td>'+badgeCustom(p.preorder?'接受預購':'不接受',p.preorder?'blue':'')+'</td>':'<td class="num">'+esc(money(p.price))+'</td><td class="num">'+p.stock+(p.stock<5?' <small>低庫存</small>':'')+'</td>')+'<td>'+badgeCustom(p.active?'上架':'未上架',p.active?'good':'')+'</td><td>'+rowLink(inv?'調整':'編輯','product-edit',p.id)+'</td></tr>'),'未有商品');
 return header(inv?'庫存':'商品',inv?'查看可售件數、預購設定，減少超賣。':'管理價格、貨號、商品描述與上架狀態。',btn('新增商品','product-new',{primary:true,icon:'plus'}))+'<section class="panel">'+toolbar('搜尋貨號、名稱或類別',inv?[['all','全部'],['low','低庫存'],['preorder','可預購']]:[['all','全部'],['active','上架'],['inactive','未上架']])+'<div id="table-results">'+t+'<div class="table-foot">共 '+rows.length+' 款商品</div></div></section>';
}
function customersPage(){
 const d=state.data,rows=d.customers.filter(c=>matches(c.name,c.email));
 return header('顧客','管理顧客資料與歷史訂單。',btn('新增顧客','customer-new',{primary:true,icon:'plus'}))+'<section class="panel">'+toolbar('搜尋姓名或電郵')+'<div id="table-results">'+table(['顧客','電郵','加入日期','#訂單數','#已收款總額',''],rows.map(c=>{const os=d.orders.filter(o=>o.customer_id===c.id),total=os.filter(o=>o.payment==='paid'&&o.status!=='cancelled').reduce((s,o)=>s+o.total,0);return '<tr><td>'+rowLink(c.name,'customer-edit',c.id)+'</td><td>'+esc(c.email)+'</td><td>'+date(c.created_at)+'</td><td class="num">'+os.length+'</td><td class="num">'+esc(money(total))+'</td><td>'+rowLink('查看','customer-edit',c.id)+'</td></tr>'}),'未有顧客')+'<div class="table-foot">共 '+rows.length+' 位顧客</div></div></section>';
}
function settingsPage(){
 const d=state.data;
 return header('店鋪設定','基本商戶設定及操作紀錄。')+'<div class="section-grid">'+panel('店鋪資料','每個店鋪擁有獨立資料範圍。','<div class="panel-body"><form id="settings-form" class="settings-form"><div class="form-grid">'+field('店鋪名稱','name','text',d.store.name,'required maxlength="100"')+field('店鋪識別碼','slug','text',d.store.slug,'readonly')+field('貨幣','currency','text',d.store.currency,'readonly')+field('管理角色','role','text',d.user.role==='owner'?'擁有人':'員工','readonly')+'</div><div class="form-error" role="alert"></div><div class="form-buttons"><button type="submit" class="btn primary" '+(d.user.role!=='owner'?'disabled':'')+'>儲存設定</button></div></form></div>')+panel('核心版本','獨立電商基礎系統','<div class="panel-body"><p class="note">目前為 Core v0.1。支援商品、顧客、訂單、庫存、店鋪隔離及營運記錄。尚未連接付款、物流、通知及公用商城。</p><p class="small-note">貨幣及識別碼在建立商戶時設定，避免已有訂單的金額或身份被更改。</p></div>')+'</div>'+panel('操作記錄','最近 50 筆操作','<div class="panel-body">'+(d.logs.length?d.logs.map(l=>'<div class="audit-record"><span>'+icon('clock')+'</span><b>'+esc(l.action)+'</b><span class="subtle">'+esc(l.detail)+'</span><time>'+date(l.created_at)+'</time></div>').join(''):empty('未有操作紀錄'))+'</div>');
}
function openModal(title,inner){modal.innerHTML='<div class="modal-head"><h2 id="modal-title">'+esc(title)+'</h2><button type="button" class="icon-btn" data-action="close" aria-label="關閉">'+icon('close')+'</button></div><div class="modal-inner">'+inner+'</div>';if(!modal.open)modal.showModal()}
function close(){if(modal.open&&!state.busy)modal.close()}
const formFooter=(label='儲存')=>'<div class="form-error" role="alert"></div><div class="form-buttons">'+btn('取消','close')+'<button type="submit" class="btn primary">'+esc(label)+'</button></div>';
const byId=(type,id)=>state.data[type].find(x=>x.id===Number(id));
function editProduct(id){const p=byId('products',id)||{name:'',sku:'',category:'',price:0,stock:0,description:'',active:1,preorder:0};openModal(id?'編輯商品':'新增商品','<form id="product-form" data-id="'+esc(id||'')+'"><div class="form-grid">'+field('商品名稱','name','text',p.name,'required maxlength="150"')+field('貨號（SKU）','sku','text',p.sku,'required maxlength="60"')+field('類別','category','text',p.category,'maxlength="100"')+field('售價 ('+currency()+')','price','number',p.price/factor(),'required min="0" step="'+1/factor()+'"')+field('可售庫存','stock','number',p.stock,'required min="0" max="1000000" step="1"')+'<label class="field full"><span>商品描述</span><textarea name="description" maxlength="5000">'+esc(p.description)+'</textarea></label><div class="field full">'+check('接受預購','preorder',bool(p.preorder),'可售庫存不足時，訂單仍可建立，欠貨數量列為預購。')+check('正式上架','active',bool(p.active),'未上架商品不可以加入新訂單。')+'</div></div>'+formFooter()+'</form>')}
function editCustomer(id){const c=byId('customers',id)||{name:'',email:''};const os=id?state.data.orders.filter(o=>o.customer_id===Number(id)):[];openModal(id?'顧客詳情':'新增顧客','<form id="customer-form" data-id="'+esc(id||'')+'"><div class="form-grid">'+field('姓名','name','text',c.name,'required maxlength="100"')+field('電郵','email','email',c.email,'required maxlength="200"')+'</div>'+formFooter()+'</form>'+(id?'<div class="panel history-panel"><div class="panel-head"><h2>歷史訂單</h2></div>'+table(['訂單','付款','#總額'],os.map(o=>'<tr><td>'+rowLink(o.number,'order-edit',o.id)+'</td><td>'+badge(o.payment)+'</td><td class="num">'+esc(money(o.total,o.currency))+'</td></tr>'),'未有訂單')+'</div>':''))}
function orderLine(){let options=state.data.products.filter(p=>p.active).map(p=>[p.id,p.sku+' · '+p.name+' · '+money(p.price)]);return '<div class="order-line">'+select('商品','product_id',options,options[0]?.[0])+field('數量','qty','number',1,'min="1" max="1000" step="1" required')+'<button type="button" class="icon-btn" data-action="remove-line" aria-label="移除商品">'+icon('close')+'</button></div>'}
function newOrder(){if(!state.data.customers.length){notify('請先新增顧客',true);return editCustomer()}if(!state.data.products.some(p=>p.active)){notify('請先新增並上架商品',true);return editProduct()}openModal('建立訂單','<form id="order-form">'+select('顧客','customer_id',state.data.customers.map(c=>[c.id,c.name+' · '+c.email]),state.data.customers[0].id)+'<div id="order-lines">'+orderLine()+'</div>'+btn('加入商品','add-line',{icon:'plus',small:true})+'<div class="order-summary"><span>預計總額</span><strong id="order-estimate">—</strong></div><div class="note">訂單將按儲存時的商品價格建立快照，並扣減足夠的現貨；接受預購的不足件數另列。付款及出貨狀態需手動更新。</div>'+formFooter('建立訂單')+'</form>');orderEstimate()}
function orderEstimate(){const total=[...modal.querySelectorAll('.order-line')].reduce((s,r)=>s+(byId('products',r.querySelector('[name="product_id"]').value)?.price||0)*(Number(r.querySelector('[name="qty"]').value)||0),0);const out=document.querySelector('#order-estimate');if(out)out.textContent=money(total)}
function editOrder(id){const o=byId('orders',id);if(!o)return;openModal(o.number,'<div class="note">顧客：'+rowLink(o.customer,'customer-edit',o.customer_id)+' · '+date(o.created_at)+'</div><div class="table-wrap"><table><thead><tr><th>商品快照</th><th class="num">數量</th><th class="num">金額</th></tr></thead><tbody>'+o.items.map(l=>'<tr><td><b>'+esc(l.name)+'</b><small>'+esc(l.sku)+(l.qty>l.reserved?' · '+(l.qty-l.reserved)+' 件預購':'')+'</small></td><td class="num">'+l.qty+'</td><td class="num">'+esc(money(l.qty*l.price,o.currency))+'</td></tr>').join('')+'</tbody></table></div><div class="order-summary"><span>訂單金額</span><strong>'+esc(money(o.total,o.currency))+'</strong></div><form id="status-form" data-id="'+o.id+'"><div class="status-grid">'+select('訂單狀態','status',statusesOptions(['processing','completed','cancelled']),o.status)+select('付款（人工）','payment',statusesOptions(['pending','paid','refunded']),o.payment)+select('物流','shipment',statusesOptions(['unfulfilled','shipped','delivered']),o.shipment)+'</div><p class="small-note">取消尚未出貨的訂單會退回已預留庫存；付款標記不代表已執行實際收款或退款。</p>'+formFooter('更新狀態')+'</form>')}
function openSearch(){openModal('全域搜尋','<label class="search-input">'+icon('search')+'<input id="global-query" placeholder="商品貨號、訂單編號或顧客" aria-label="搜尋"></label><div id="search-results" class="search-results">'+empty('輸入關鍵字','搜尋所有商品、訂單、顧客。')+'</div>');modal.querySelector('#global-query').focus()}
function searchAll(q){let d=state.data,quick=q.trim().toLowerCase(),out=[];if(!quick)return empty('輸入關鍵字','搜尋所有商品、訂單、顧客。');for(const [k,label,name,action,search] of [['products','商品','name','product-edit',p=>p.name+' '+p.sku],['orders','訂單','number','order-edit',o=>o.number+' '+o.customer],['customers','顧客','name','customer-edit',c=>c.name+' '+c.email]])for(const item of d[k].filter(o=>search(o).toLowerCase().includes(quick)).slice(0,6))out.push('<button class="search-result" data-action="'+action+'" data-id="'+item.id+'">'+icon(k)+'<b>'+esc(item[name])+'</b><span class="subtle">'+label+'</span>'+icon('right')+'</button>');return out.join('')||empty('沒有搜尋結果')}
async function refresh(){state.data=await api('state')}
async function init(){try{await refresh();render()}catch(e){if(e.status===401)login();else app.innerHTML='<div class="loading">'+empty('未能載入店鋪',e.message)+btn('重試','retry')+'</div>'}}
document.addEventListener('click',async e=>{
 const target=e.target.closest('[data-action]');if(!target)return;const action=target.dataset.action,id=target.dataset.id;
 try{switch(action){
 case 'menu':document.querySelector('.sidebar')?.classList.toggle('open');break;
 case 'nav':case 'jump':go(id,target.dataset.filter||'all');break;
 case 'filter':state.filter=id;document.querySelector('#page').innerHTML=pageContent();break;
 case 'product-new':editProduct();break;case 'product-edit':editProduct(id);break;
 case 'customer-new':editCustomer();break;case 'customer-edit':editCustomer(id);break;
 case 'order-new':newOrder();break;case 'order-edit':editOrder(id);break;
 case 'remove-line':if(modal.querySelectorAll('.order-line').length>1){target.closest('.order-line').remove();orderEstimate()}break;
 case 'add-line':if(modal.querySelectorAll('.order-line').length<30){document.querySelector('#order-lines').insertAdjacentHTML('beforeend',orderLine());orderEstimate()}break;
 case 'global-search':openSearch();break;
 case 'close':close();break;
 case 'logout':await api('logout',{});state.data=null;modal.close();login();break;
 case 'retry':await init();break;
 case 'reset-demo':if(confirm('重設所有本瀏覽器示範資料？')){demoData=seed();saveDemo();await refresh();go('overview');notify('已重設示範資料')}break;
 }}catch(err){notify(err.message,true)}
});
document.addEventListener('input',e=>{
 if(e.target.id==='page-search'){state.query=e.target.value;let template=document.createElement('template');template.innerHTML=pageContent();const results=template.content.querySelector('#table-results');if(results)document.querySelector('#table-results').innerHTML=results.innerHTML}
 if(e.target.id==='global-query')document.querySelector('#search-results').innerHTML=searchAll(e.target.value);
 if(e.target.closest('#order-form'))orderEstimate();
});
document.addEventListener('change',e=>{if(e.target.closest('#order-form'))orderEstimate()});
document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'&&state.data){e.preventDefault();openSearch()}});
modal.addEventListener('click',e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}});
modal.addEventListener('cancel',e=>{if(state.busy)e.preventDefault()});
document.addEventListener('submit',async e=>{
 const form=e.target;if(!form.id.endsWith('-form'))return;e.preventDefault();if(state.busy)return;const input=new FormData(form),data=Object.fromEntries(input),err=form.querySelector('.form-error'),submit=form.querySelector('[type="submit"]');
 state.busy=true;if(err)err.textContent='';if(submit)submit.disabled=true;
 try{let written=false,result;if(form.id==='login-form'){await api('login',data);await refresh();go('overview');notify('登入成功');return}
 if(form.id==='product-form'){let price=Number(data.price)*factor();if(!Number.isFinite(price)||Math.abs(price-Math.round(price))>1e-6)throw Error('請輸入正確售價');result=await api('products',{...(form.dataset.id?{id:Number(form.dataset.id)}:{}),name:data.name,sku:data.sku,category:data.category,description:data.description,price:Math.round(price),stock:Number(data.stock),preorder:input.has('preorder'),active:input.has('active')});written=true}
 else if(form.id==='customer-form'){result=await api('customers',{...(form.dataset.id?{id:Number(form.dataset.id)}:{}),name:data.name,email:data.email});written=true}
 else if(form.id==='order-form'){const items=[...form.querySelectorAll('.order-line')].map(r=>({product_id:Number(r.querySelector('[name="product_id"]').value),qty:Number(r.querySelector('[name="qty"]').value)}));result=await api('orders',{customer_id:Number(data.customer_id),items});written=true}
 else if(form.id==='status-form'){const was=byId('orders',form.dataset.id);if(data.status==='cancelled'&&was.status!=='cancelled'&&!confirm('確認取消訂單？已預留庫存會退回。'))return;result=await api('order-status',{id:Number(form.dataset.id),status:data.status,payment:data.payment,shipment:data.shipment});written=true}
 else if(form.id==='settings-form'){result=await api('settings',{name:data.name});written=true}
 if(written){if(modal.open)modal.close();await refresh();if(form.id==='order-form'){go('orders');editOrder(result.id)}else render();notify('已成功儲存')}
 }catch(error){if(err)err.textContent=error.message;else notify(error.message,true);if(error.status===401&&form.id!=='login-form'){if(modal.open)modal.close();state.data=null;login('登入已逾時，請重新登入')}}
 finally{state.busy=false;if(submit)submit.disabled=false}
});
init();
})();
