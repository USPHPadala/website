async function grab(){
const clean=s=>{const d=new DOMParser().parseFromString(String(s||""),"text/html");return(d.body.textContent||"").replace(/\s+/g," ").trim()};
const meta=n=>{const e=document.querySelector('meta[property="'+n+'"],meta[name="'+n+'"],meta[itemprop="'+n+'"]');return e?e.content:""};
const nodes=[];const walk=x=>{if(Array.isArray(x))x.forEach(walk);else if(x&&typeof x==="object"){nodes.push(x);if(x["@graph"])walk(x["@graph"]);if(x.mainEntity)walk(x.mainEntity)}};
document.querySelectorAll('script[type="application/ld+json"]').forEach(s=>{try{walk(JSON.parse(s.textContent))}catch(e){}});
const is=(n,t)=>[].concat(n["@type"]).includes(t);
const ld=nodes.find(n=>is(n,"ProductGroup"))||nodes.find(n=>is(n,"Product"))||{};
const vars=[].concat(ld.hasVariant||[]);
const offers=[].concat(ld.offers||(vars[0]&&vars[0].offers)||[]);
const of0=offers[0]||{};
let name=ld.name||"",brand=(ld.brand&&(ld.brand.name||ld.brand))||"",desc=ld.description||"",price=of0.price||of0.lowPrice||(of0.priceSpecification&&[].concat(of0.priceSpecification)[0].price)||"",cur=of0.priceCurrency||"",opts=[];
let img=[].concat(ld.image||(vars[0]&&vars[0].image)||[])[0]||"";img=img.url||img.contentUrl||img;
const out=o=>/OutOfStock|SoldOut|Discontinued/i.test((o&&o.availability)||"");
if(vars.length>1)opts=vars.map(v=>(v.name||v.sku||"").replace(name,"").replace(/^[\s\-,|]+/,"")+(out([].concat(v.offers||[])[0])?" | sold out":""));
const m=location.pathname.match(/\/products\/([^\/]+)/);
if(m){try{const r=await fetch(location.origin+"/products/"+m[1]+".js");const p=await r.json();name=p.title||name;brand=p.vendor||brand;desc=p.description||desc;const vs=p.variants||[];const sel=new URLSearchParams(location.search).get("variant");const v=vs.find(x=>String(x.id)===sel)||vs.find(x=>x.available)||vs[0];if(v&&!price)price=v.price/100;if(v&&sel)price=v.price/100;if(vs.length>1)opts=vs.map(x=>x.title+(x.available?"":" | sold out"));if(!img&&p.featured_image)img=p.featured_image}catch(e){}}
const h1=document.querySelector("h1");
name=name||meta("og:title")||(h1&&h1.innerText)||document.title;
desc=desc||meta("og:description")||meta("description");
img=img||meta("og:image");
price=price||meta("product:price:amount")||meta("og:price:amount")||meta("price");
cur=cur||meta("product:price:currency")||meta("og:price:currency")||meta("priceCurrency")||(window.Shopify&&window.Shopify.currency&&window.Shopify.currency.active)||"";
if(!price){const e=document.querySelector('[itemprop="price"],.a-price .a-offscreen,[data-testid*="price"],[class*="price"]');const t=e?(e.getAttribute("content")||e.textContent):"";const n=t.match(/(₱|PHP|US\$|USD|\$)?\s?(\d[\d,]*(\.\d+)?)/);if(n){price=n[2];cur=cur||(/₱|PHP/.test(n[1]||"")?"PHP":/\$|USD/.test(n[1]||"")?"USD":"")}}
let data="";
if(img){try{img=new URL(img,location.href).href;if(location.protocol==="https:")img=img.replace(/^http:/,"https:");const b=await createImageBitmap(await(await fetch(img)).blob());const k=Math.min(1,600/Math.max(b.width,b.height));const c=document.createElement("canvas");c.width=c.height=Math.round(Math.max(b.width,b.height)*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(b,(c.width-b.width*k)/2,(c.height-b.height*k)/2,b.width*k,b.height*k);data=c.toDataURL("image/jpeg",0.8)}catch(e){}}
const text="PADALA1:"+JSON.stringify({link:location.href,name:clean(name).slice(0,120),brand:clean(brand).slice(0,60),desc:clean(desc).slice(0,160),price:String(price).replace(/,/g,""),cur:cur,opts:opts.slice(0,60),img:data,imgUrl:data?"":img});
const old=document.getElementById("padala-box");if(old)old.remove();
const el=(t,s,x)=>{const e=document.createElement(t);e.style.cssText=s;if(x)e.textContent=x;return e};
const box=el("div","position:fixed;z-index:2147483647;top:16px;right:16px;width:300px;background:#fff;color:#13263b;border:2px solid #13263b;border-radius:14px;padding:14px;font:15px/1.4 sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.3)");box.id="padala-box";
box.append(el("b","display:block",clean(name).slice(0,80)),el("div","margin:4px 0 10px",(price?cur+" "+price:"No price found")+(data?", photo included":", no photo")));
const ta=el("textarea","width:100%;height:54px;font-size:11px");ta.value=text;
const bs="margin:8px 8px 0 0;padding:9px 14px;border:0;border-radius:10px;font-weight:700;cursor:pointer;";
const cp=el("button",bs+"background:#1c5f9c;color:#fff","Copy product");cp.onclick=async()=>{try{await navigator.clipboard.writeText(text)}catch(e){ta.select();document.execCommand("copy")}cp.textContent="Copied. Paste it in your portal."};
const x=el("button",bs+"background:#eee;color:#13263b","Close");x.onclick=()=>box.remove();
box.append(ta,cp,x);document.body.append(box);
}
