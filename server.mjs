import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { openDB, hashToken, verifyPassword } from './db.mjs';
const files={
 '/':['index.html','text/html; charset=utf-8'],
 '/app.js':['app.js','text/javascript; charset=utf-8'],
 '/style.css':['style.css','text/css; charset=utf-8']
};
const safeText=(v,n=100)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>n)throw Error('請輸入有效資料');return v.trim()};
const integer=(v,min=0,max=100000000)=>{if(!Number.isInteger(v)||v<min||v>max)throw Error('數值不正確');return v};
const enumV=(v,allowed)=>{if(!allowed.includes(v))throw Error('狀態不正確');return v};
const flag=v=>v===true||v===1?1:0;
function own(db,table,store,id){const row=db.prepare('SELECT * FROM '+table+' WHERE store_id=? AND id=?').get(store,integer(id,1));if(!row)throw Error('找不到紀錄');return row}
function transaction(db,fn){db.exec('BEGIN IMMEDIATE');try{const r=fn();db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e;}}
export function makeServer(db=openDB(process.env.COMMERCE_DB),{secureCookie=false}={}){
 const attempts=new Map();
 const cookie=(token,maxAge)=>'oc_session='+token+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+maxAge+(secureCookie?'; Secure':'');
 const app=createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
  const json=(status,x)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});res.end(JSON.stringify(x))};
  let url;try{url=new URL(req.url,'http://localhost')}catch{return json(400,{error:'Invalid URL'})}const path=url.pathname;
  if(files[path]&&req.method==='GET'){const [file,type]=files[path];res.writeHead(200,{'Content-Type':type});res.end(readFileSync(new URL('./public/'+file,import.meta.url)));return;}
  if(!path.startsWith('/api/'))return json(404,{error:'Not found'});
  try{
   const token=req.headers.cookie?.match(/(?:^|;\s*)oc_session=([a-f0-9]{64})(?:;|$)/)?.[1];
   const current=token&&db.prepare('SELECT u.id,u.store_id,u.email,u.role,s.name,s.slug,s.currency FROM sessions a JOIN users u ON u.id=a.user_id JOIN stores s ON s.id=u.store_id WHERE a.token_hash=? AND a.expires_at>?').get(hashToken(token),Date.now());
   let body={};
   if(req.method==='POST'){
    if(req.headers['sec-fetch-site']==='cross-site'||(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host))return json(403,{error:'Invalid request origin'});
    if(!String(req.headers['content-type']).startsWith('application/json'))return json(415,{error:'JSON required'});
    let size=0,chunks=[];for await(const c of req){size+=c.length;if(size>128000){return json(413,{error:'Request too large'})}chunks.push(c);}
    body=JSON.parse(Buffer.concat(chunks).toString());if(!body||typeof body!=='object'||Array.isArray(body))throw Error('Invalid request');
   }
   if(path==='/api/login'&&req.method==='POST'){
    const key=req.socket.remoteAddress||'local';if(attempts.size>1000)for(const [k,v] of attempts){if(Date.now()-v.t>60000)attempts.delete(k);}if(attempts.size>10000&&!attempts.has(key))return json(429,{error:'請稍後再試'});let hit=attempts.get(key)||{n:0,t:Date.now()};
    if(Date.now()-hit.t>60000)hit={n:0,t:Date.now()};
    if(++hit.n>8)return json(429,{error:'登入次數過多，請稍後再試'});attempts.set(key,hit);
    const user=db.prepare('SELECT u.* FROM users u JOIN stores s ON s.id=u.store_id WHERE s.slug=? AND u.email=?').get(String(body.slug||''),String(body.email||'').toLowerCase());
    if(!user||!verifyPassword(body.password,user.password_hash))return json(401,{error:'登入資料不正確'});
    const newToken=randomBytes(32).toString('hex');db.prepare('DELETE FROM sessions WHERE expires_at<=?').run(Date.now());db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hashToken(newToken),user.id,Date.now()+12*3600000);
    res.setHeader('Set-Cookie',cookie(newToken,43200));return json(200,{ok:true});
   }
   if(!current)return json(401,{error:'請先登入'});
   const sid=current.store_id,uid=current.id;
   const audit=(action,detail)=>db.prepare('INSERT INTO audit(store_id,user_id,action,detail) VALUES(?,?,?,?)').run(sid,uid,action,detail);
   if(path==='/api/logout'&&req.method==='POST'){db.prepare('DELETE FROM sessions WHERE token_hash=?').run(hashToken(token));res.setHeader('Set-Cookie',cookie('',0));return json(200,{ok:true});}
   if(path==='/api/state'&&req.method==='GET'){
    const products=db.prepare('SELECT * FROM products WHERE store_id=? ORDER BY id DESC').all(sid);
    const customers=db.prepare('SELECT * FROM customers WHERE store_id=? ORDER BY id DESC').all(sid);
    const orders=db.prepare('SELECT o.*,c.name customer FROM orders o JOIN customers c ON o.store_id=c.store_id AND o.customer_id=c.id WHERE o.store_id=? ORDER BY id DESC').all(sid).map(o=>({...o,items:db.prepare('SELECT sku,name,qty,price,reserved,product_id FROM order_items WHERE store_id=? AND order_id=?').all(sid,o.id)}));
    const logs=db.prepare('SELECT action,detail,created_at FROM audit WHERE store_id=? ORDER BY id DESC LIMIT 50').all(sid);
    return json(200,{store:{name:current.name,slug:current.slug,currency:current.currency},user:{email:current.email,role:current.role},products,customers,orders,logs});
   }
   if(req.method!=='POST')return json(404,{error:'Not found'});
   if(path==='/api/products'){
    const sku=safeText(body.sku,60),name=safeText(body.name,150),category=String(body.category||'').slice(0,100),description=String(body.description||'').slice(0,5000);
    const values=[sku,name,category,integer(body.price),integer(body.stock,0,1000000),flag(body.preorder),flag(body.active),description];
    const id=transaction(db,()=>{let id=body.id;if(id){own(db,'products',sid,id);db.prepare('UPDATE products SET sku=?,name=?,category=?,price=?,stock=?,preorder=?,active=?,description=? WHERE id=? AND store_id=?').run(...values,id,sid);}else{id=Number(db.prepare('INSERT INTO products(sku,name,category,price,stock,preorder,active,description,store_id) VALUES(?,?,?,?,?,?,?,?,?)').run(...values,sid).lastInsertRowid)}audit('商品儲存',sku);return id});
    return json(200,{id});
   }
   if(path==='/api/customers'){
    const name=safeText(body.name,100),email=safeText(body.email,200).toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email))throw Error('請輸入正確電郵');
    const id=transaction(db,()=>{let id=body.id;if(id){own(db,'customers',sid,id);db.prepare('UPDATE customers SET name=?,email=? WHERE id=? AND store_id=?').run(name,email,id,sid)}else{id=Number(db.prepare('INSERT INTO customers(name,email,store_id) VALUES(?,?,?)').run(name,email,sid).lastInsertRowid)}audit('顧客儲存',String(id));return id});return json(200,{id});
   }
   if(path==='/api/orders'){
    const id=transaction(db,()=>{
     own(db,'customers',sid,body.customer_id);if(!Array.isArray(body.items)||!body.items.length||body.items.length>30)throw Error('請選擇商品');
     const groups=new Map();for(const item of body.items){const p=integer(item.product_id,1);groups.set(p,(groups.get(p)||0)+integer(item.qty,1,1000));}
     let total=0;const lines=[];
     for(const [pid,qty] of groups){integer(qty,1,1000);const p=own(db,'products',sid,pid);if(!p.active)throw Error('商品未上架');if(qty>p.stock&&!p.preorder)throw Error('商品庫存不足');const reserved=Math.min(p.stock,qty);total+=p.price*qty;integer(total,0,1000000000);lines.push({...p,qty,reserved});}
     const number='OC-'+randomBytes(6).toString('hex').toUpperCase();const id=Number(db.prepare('INSERT INTO orders(store_id,number,customer_id,total,currency) VALUES(?,?,?,?,?)').run(sid,number,body.customer_id,total,current.currency).lastInsertRowid);
     for(const p of lines){db.prepare('INSERT INTO order_items(store_id,order_id,product_id,sku,name,qty,price,reserved) VALUES(?,?,?,?,?,?,?,?)').run(sid,id,p.id,p.sku,p.name,p.qty,p.price,p.reserved);db.prepare('UPDATE products SET stock=stock-? WHERE store_id=? AND id=?').run(p.reserved,sid,p.id);}
     audit('建立訂單',number);return id;
    });return json(200,{id});
   }
   if(path==='/api/order-status'){
    const id=integer(body.id,1);
    transaction(db,()=>{const o=own(db,'orders',sid,id);const status=enumV(body.status,['processing','completed','cancelled']),payment=enumV(body.payment,['pending','paid','refunded']),shipment=enumV(body.shipment,['unfulfilled','shipped','delivered']);
     if(o.shipment!=='unfulfilled'&&shipment==='unfulfilled')throw Error('已出貨訂單不可重設為未出貨');if(o.shipment==='delivered'&&shipment==='shipped')throw Error('已送達訂單不可重設為已出貨');if(o.status==='cancelled'&&status!=='cancelled')throw Error('已取消訂單不可重開');if(o.payment==='paid'&&payment==='pending')throw Error('已收款訂單不可重設為待核實');if(o.payment==='refunded'&&payment!=='refunded')throw Error('已退款訂單不可再確認付款');if(payment==='refunded'&&o.payment!=='paid'&&o.payment!=='refunded')throw Error('只可標記已收款訂單為退款');if(status==='cancelled'&&(shipment!=='unfulfilled'||o.shipment!=='unfulfilled'))throw Error('已出貨訂單不可直接取消');
     if(status==='cancelled'&&o.status!=='cancelled'){for(const line of db.prepare('SELECT product_id,reserved FROM order_items WHERE store_id=? AND order_id=?').all(sid,id)){db.prepare('UPDATE products SET stock=stock+? WHERE store_id=? AND id=?').run(line.reserved,sid,line.product_id)}}
     db.prepare('UPDATE orders SET status=?,payment=?,shipment=? WHERE store_id=? AND id=?').run(status,payment,shipment,sid,id);audit('更新訂單',o.number+' · '+status+' / '+payment+' / '+shipment);
    });return json(200,{ok:true});
   }
   if(path==='/api/settings'){
    if(current.role!=='owner')return json(403,{error:'只有擁有人可以更改設定'});
    const name=safeText(body.name,100);
    transaction(db,()=>{db.prepare('UPDATE stores SET name=? WHERE id=?').run(name,sid);audit('更新店鋪設定',name)});return json(200,{ok:true});
   }
   return json(404,{error:'Not found'});
  }catch(e){const msg=String(e.message||'資料有誤');if(e.code?.startsWith('ERR_SQLITE'))return json(400,{error:'資料重複或未能儲存'});return json(400,{error:msg.length<200?msg:'資料有誤'});}
 });
 return app;
}
if(process.argv[1]&&new URL(import.meta.url).pathname===process.argv[1]) {
 const port=Number(process.env.PORT||8787),host=process.env.HOST||'127.0.0.1';
 makeServer(undefined,{secureCookie:process.env.COOKIE_SECURE==='1'}).listen(port,host,()=>console.log('Open Commerce listening at http://'+host+':'+port));
}
