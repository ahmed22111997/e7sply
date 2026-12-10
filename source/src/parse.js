// Text parsers: quick-entry lines ("rice 15, eggs 8") and invoice text from OCR / PDF.
import {today,addDays,pad2} from './core.js';
export const DEFCATS=['Groceries','Fish & Seafood','Vegetables & Fruits','Restaurants & Takeaway','Transportation','Housing','Utilities','Shopping','Healthcare','Entertainment','Tabby Installments','Other'];
export const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const AR='٠١٢٣٤٥٦٧٨٩';
export const norm=s=>s.replace(/[٠-٩]/g,d=>AR.indexOf(d)).replace(/٫/g,'.').replace(/[،؛]/g,',');
const CURW=/^(aed|dh|dhs|dirham|dirhams|د\.?إ|درهم|دراهم)$/i;
const UNITW=/^(kg|kgs|g|gm|l|ltr|pcs|pc|x|كيلو|كغ|كجم|جرام|غرام|لتر|حبة|حبات|قطعة|علبة)$/i;
const FILL=new Set(['tabby','تابي','bought','buy','paid','spent','for','and','at','on','the','a','of','today','yesterday','اشتريت','دفعت','صرفت','ب','بـ','في','اليوم','أمس','امس','و']);
const KEYS=[['Fish & Seafood',/fish|shrimp|salmon|tuna|prawn|سمك|روبيان|جمبري|سلمون|سالمون|هامور/i],['Vegetables & Fruits',/tomato|potato|onion|apple|banana|fruit|veg|cucumber|طماطم|بطاطس|بصل|تفاح|موز|خضار|فواكه|خيار|برتقال/i],['Groceries',/rice|riz|egg|milk|bread|sugar|flour|oil|chicken|meat|cheese|رز|أرز|ارز|بيض|حليب|خبز|سكر|دقيق|زيت|دجاج|لحم|جبن|grocer|supermarket|super market|hypermarket|carrefour|lulu|spinneys|بقالة|سوبرماركت|سوبر ماركت|هايبر|كارفور|لولو/i],['Restaurants & Takeaway',/restaurant|cafe|coffee|pizza|burger|lunch|dinner|مطعم|قهوة|كافيه|بيتزا|برجر|غداء|عشاء|food|mcdonald|kfc|takeaway|وجبة|ماكدونالدز/i],['Transportation',/taxi|uber|careem|fuel|petrol|metro|salik|parking|bus|تاكسي|بنزين|مترو|سالك|موقف|باص/i],['Housing',/rent|إيجار|ايجار/i],['Utilities',/dewa|electric|water|internet|etisalat|phone|كهرباء|ماء|مياه|انترنت|إنترنت|ديوا|فاتورة/i],['Healthcare',/pharmacy|doctor|medicine|clinic|صيدلية|دواء|طبيب|عيادة/i],['Entertainment',/cinema|netflix|game|movie|سينما|نتفلكس|لعبة|فيلم/i],['Shopping',/clothes|shoes|shirt|bag|ملابس|حذاء|قميص|شنطة|noon|amazon|namshi|shein|jewel|gold|eagle|ikea|mall|نون|أمازون|ذهب|مجوهرات|المول/i]];
export const guessCat=(name,cats,tabby)=>{const c=cats.find(x=>name.toLowerCase().includes(x.n.toLowerCase())&&!DEFCATS.includes(x.n));if(c)return c.n;const k=KEYS.find(([,r])=>r.test(name));return k?k[0]:(tabby?'Tabby Installments':'Other')};
export function parse(text,cats){
  const tabby=/tabby|تابي/i.test(text);const t=norm(text);const date=/yesterday|أمس|امس/i.test(t)?addDays(-1):today();
  return t.split(/[\n,;]+|\.(?!\d)|\s+and\s+|\s+و\s+/i).map(s=>s.trim()).filter(Boolean).map(seg=>{
    const tk=seg.replace(/(\d)([A-Za-z\u0600-\u06FF])/g,'$1 $2').replace(/([A-Za-z\u0600-\u06FF])(\d)/g,'$1 $2').split(/\s+/);
    const nums=tk.map((w,i)=>/^\d+(\.\d+)?$/.test(w)?i:-1).filter(i=>i>=0);
    if(!nums.length&&!tk.some(w=>!FILL.has(w.toLowerCase())&&!CURW.test(w)))return null;
    let ai=nums.find(i=>CURW.test(tk[i+1]||''));if(ai===undefined&&nums.length)ai=nums[nums.length-1];
    let qi=nums.find(i=>i!==ai&&(i===0||UNITW.test(tk[i+1]||'')));
    const qty=qi===undefined?'':tk[qi]+(UNITW.test(tk[qi+1]||'')?' '+tk[qi+1]:'');
    const name=tk.filter((w,i)=>i!==ai&&i!==qi&&!CURW.test(w)&&!UNITW.test(w)&&!FILL.has(w.toLowerCase())&&!/^\d+(\.\d+)?$/.test(w)).join(' ').trim();
    return{key:uid(),name:name||(tabby?'Tabby':'—'),amount:ai===undefined?'':tk[ai],qty,cat:guessCat(name,cats,tabby),pay:tabby?'Tabby':'Cash',date};
  }).filter(Boolean);
}

export function parseInvoice(text,cats){
  const T=norm(text).replace(/[\u200e\u200f]/g,'').replace(/(\d),(\d{2})(?!\d)/g,'$1.$2');
  const lines=T.split(/\n+/).map(s=>s.replace(/\s+/g,' ').trim()).filter(Boolean);
  const dec=s=>(s.match(/\d{1,3}(?:,\d{3})+\.\d{1,2}|\d+\.\d{1,2}/g)||[]).map(x=>+x.replace(/,/g,''));
  const bad=/excluding|باستثناء|taxable|sub\s*total|subtotal|discount|vat\s*(amt|rate)/i,incl=/including\s*vat|incl\.?\s*vat|inclusive\s*of\s*vat/ig;
  const pri=[/including\s*vat|incl\.?\s*vat|inclusive\s*of\s*vat|شامل/i,/grand\s*total|total\s*amount|amount\s*due|total\s*due|balance\s*due|net\s*payable|net\s*amount|amount\s*paid|total\s*payable|صافي|المبلغ\s*المدفوع|إجمالي|اجمالي|الإجمالي|الاجمالي|المجموع|المبلغ\s*المستحق/i,/\btotal\b/i];
  let amount='';
  for(const re of pri){for(let i=lines.length-1;i>=0;i--){const l=lines[i];if(re.test(l)&&!bad.test(l)&&!/\bvat\b/i.test(l.replace(incl,''))){let n=dec(l);if(!n.length&&lines[i+1]&&/^[^A-Za-z\u0600-\u06FF]*$/.test(lines[i+1]))n=dec(lines[i+1]);if(n.length){amount=Math.max(...n);break}}}if(amount!=='')break}
  if(amount===''){const n=dec(lines.filter(l=>!/cash|change|tender|نقد|الباقي|المتبقي/i.test(l)).join('\n'));if(n.length)amount=Math.max(...n)}
  const valid=(d,m,y)=>m>=1&&m<=12&&d>=1&&d<=31&&y>=2000&&y<=2100;
  const dates=l=>{const o=[];for(const m of l.matchAll(/\b(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\b/g)){const a=+m[1],b=+m[2],y=+m[3];if(!valid(a,b,y))continue;const A=y+'-'+pad2(b)+'-'+pad2(a);if(a<=12&&b<=12&&a!==b){const B=y+'-'+pad2(a)+'-'+pad2(b),nw=new Date(today()+'T00:00:00');o.push(Math.abs(new Date(B+'T00:00:00')-nw)<Math.abs(new Date(A+'T00:00:00')-nw)?B:A)}else o.push(A)}for(const m of l.matchAll(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/g))if(valid(+m[3],+m[2],+m[1]))o.push(m[1]+'-'+pad2(+m[2])+'-'+pad2(+m[3]));const MON=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'],MAR=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
    const mi=w=>{w=w.toLowerCase().replace(/[إا]بريل/,'أبريل').replace(/اغسطس/,'أغسطس').replace(/اكتوبر/,'أكتوبر');const a=MON.indexOf(w.slice(0,3));return a>=0?a+1:MAR.indexOf(w)+1};
    for(const m of l.matchAll(/\b(\d{1,2})[\s\-.]*([A-Za-z]{3,9}|[\u0600-\u06FF]{4,7})\.?,?[\s\-]*(\d{4})/g)){const mo=mi(m[2]);if(mo&&valid(+m[1],mo,+m[3]))o.push(m[3]+'-'+pad2(mo)+'-'+pad2(+m[1]))}
    for(const m of l.matchAll(/\b([A-Za-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})/g)){const mo=mi(m[1]);if(mo&&valid(+m[2],mo,+m[3]))o.push(m[3]+'-'+pad2(mo)+'-'+pad2(+m[2]))}
    return o};
  let date='';
  for(const l of lines){if(/date|تاريخ|التاريخ/i.test(l)){const d=dates(l);if(d.length){date=d[0];break}}}
  if(!date)for(const l of lines){const d=dates(l);if(d.length){date=d[0];break}}
  const clean=s=>s.replace(/[^\x20-\x7E]+/g,' ').replace(/(^|\s)[.\-,:;]+(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
  let vendor='';const sm=T.match(/(?:seller\s*name|merchant(?:\s*name)?|vendor|sold\s*by|اسم\s*البائع)\s*[:：]\s*([^\n]+)/i);
  if(sm)vendor=clean(sm[1]);
  if(vendor.length<2){const cm=T.match(/\b([A-Z][A-Za-z0-9&'.\- ]{1,30}?\s(?:LLC|L\.L\.C|Ltd|Limited|Inc|Co|Trading|Est|FZE|FZ-LLC|FZCO|Corp))\b/);if(cm)vendor=cm[1].trim()}
  if(vendor.length<2){const fl=lines.find(l=>/[A-Za-z\u0600-\u06FF]{3,}/.test(l)&&!/invoice|receipt|tax|فاتورة|إيصال/i.test(l));if(fl)vendor=(clean(fl)||fl).slice(0,40)}
  let item='';for(const l of lines){const m=l.match(/^\d{1,2}\s+([A-Za-z][A-Za-z0-9 &'\/.\-]{3,50}?)\s+\d+(?:\.\d+)?\s+\d+\.\d{2}/);if(m){item=m[1].trim();break}}
  const inv=(T.match(/invoice\s*(?:no|number|#)\.?\s*[:.]?\s*([A-Z0-9][A-Z0-9\-\/]{3,})/i)||[])[1]||(T.match(/\b[A-Z]{2,10}-\d{4,}\b/)||[])[0]||'';
  const tabby=/tabby|تابي/i.test(text);
  return{name:(vendor&&item?vendor+' – '+item:vendor||item||'Invoice').slice(0,80),amount:amount===''?'':String(amount),date,note:inv?'Invoice '+inv:'',cat:guessCat(vendor+' '+item,cats,tabby),pay:tabby?'Tabby':/visa|master\s*card|\bmada\b|مدى|apple\s*pay|google\s*pay|samsung\s*pay|\bamex\b|card\s*(?:payment|paid|no\.?|number|#|\*|ending)|debit|credit|بطاقة|فيزا/i.test(T)?'Card':'Cash'}}
