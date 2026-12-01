/* Ari: çmimi në EUR, grafiku (24 orë / 7 / 30 ditë), llogaritësi dhe lira */
(function(){
var OZ=31.1034768,CK="goldPriceV2",HK="goldHistV2",PRICE_TTL=60*1000,HIST_TTL=6*3600*1000;
var range=30,unit="g21",data=null,timer=null,active=false,target=null,run=0;

var css=
".gold-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px;box-shadow:0 1px 2px rgba(0,0,0,.04)}"+
".gold-box:last-child{margin-bottom:0}"+
".gold-big{font-size:30px;font-weight:700;line-height:1.1}"+
".gold-sub{font-size:13px;color:var(--muted);margin-top:4px}"+
".gold-up{color:#12a150}.gold-down{color:#e11d2e}"+
".gold-row{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px;padding:6px 0}"+
".gold-row b{font-size:22px;line-height:1}"+
".gold-tabs{display:flex;gap:8px;margin:10px 0 4px}"+
".gold-tab{flex:1;min-height:36px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--text);font:inherit;font-size:14px;cursor:pointer}"+
".gold-tab.on{border-color:var(--accent);background:color-mix(in srgb,var(--accent) 14%,var(--card))}"+
".gold-chart svg{display:block;width:100%;height:auto}"+
".gold-fields{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}"+
".gold-fields label{display:flex;flex-direction:column;gap:4px;font-size:13px;color:var(--muted)}"+
".gold-fields select{width:100%;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);font-size:16px}"+
".gold-total{font-size:26px;font-weight:700;color:var(--accent)}"+
".gold-btn{min-height:40px;padding:0 14px;border:1px solid var(--line);border-radius:12px;background:var(--card);color:var(--text);font:inherit;font-size:14px;cursor:pointer}";
var st=document.createElement("style");st.textContent=css;document.head.appendChild(st);

function fmt(n,d){
  d=d==null?2:d;
  try{return n.toLocaleString("sq-AL",{minimumFractionDigits:d,maximumFractionDigits:d});}
  catch(e){return n.toFixed(d);}
}
function eur(n,d){return fmt(n,d)+" €";}
function hhmm(t){return new Date(t).toLocaleTimeString("sq-AL",{hour:"2-digit",minute:"2-digit",hour12:false});}
function okJson(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();}
function readCache(k,ttl){
  try{var c=JSON.parse(localStorage.getItem(k)||"null");if(c&&Date.now()-c.time<ttl)return c;}catch(e){}
  return null;
}
function writeCache(k,o){try{localStorage.setItem(k,JSON.stringify(o));}catch(e){}}

/* Kurs ditor XAU→EUR/USD (pa çelës) */
function dayRate(v){
  var a="https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@"+v+"/v1/currencies/xau.json";
  var b="https://"+v+".currency-api.pages.dev/v1/currencies/xau.json";
  return fetch(a).then(okJson).catch(function(){return fetch(b).then(okJson);})
    .then(function(j){return {eur:j.xau.eur,usd:j.xau.usd};});
}

/* Çmimi aktual + pikat orare (gold.json, e mbush GitHub Action çdo 30 min)
   - ari live (USD) nga gold-api, në çdo hapje/minutë
   - EUR/USD: nga gold.json nëse është i freskët (<45 min), përndryshe kursi ditor */
var FRESH=45*60*1000;
function getPrice(){
  var c=readCache(CK,PRICE_TTL);
  if(c)return Promise.resolve(c);

  var latest=dayRate("latest");
  var live=fetch("https://api.gold-api.com/price/XAU").then(okJson).then(function(j){return j.price;}).catch(function(){return null;});
  var file=fetch("gold.json?t="+Date.now()).then(okJson).catch(function(){return null;});

  return Promise.all([latest,live,file]).then(function(r){
    var l=r[0],liveUsd=r[1],f=r[2];
    var pts=f?(f.points||[]):null;
    var fileFresh=!!(f&&f.updated&&Date.now()-f.updated<FRESH);
    var fxFresh=!!(fileFresh&&f.eurusd>0&&f.fx!=="daily"); /* USD për 1 EUR */
    var last=pts&&pts.length?pts[pts.length-1]:null;

    var price=l.eur,usd=l.usd,src="daily";
    if(liveUsd){
      var eurPerUsd=fxFresh?1/f.eurusd:l.eur/l.usd;
      price=liveUsd*eurPerUsd;usd=liveUsd;
      src=fxFresh?"live":"live-d";
    }else if(fileFresh&&last){
      price=last.v;
      usd=f.usd||(last.v*(l.usd/l.eur));
      src=fxFresh?"live":"live-d";
    }
    var out={time:Date.now(),eurOz:price,usdOz:usd,src:src,intra:pts};
    writeCache(CK,out);
    return out;
  });
}

/* Historiku ditor 30 ditë */
function getHist(){
  var c=readCache(HK,HIST_TTL);
  if(c)return Promise.resolve(c);
  var days=[];
  for(var i=30;i>=1;i--)days.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10));
  return Promise.all(days.map(function(d){
    return dayRate(d).then(function(r){return {d:d,v:r.eur};}).catch(function(){return null;});
  })).then(function(h){
    var out={time:Date.now(),hist:h.filter(Boolean)};
    writeCache(HK,out);
    return out;
  });
}

function loadData(){
  return Promise.all([getPrice(),getHist()]).then(function(r){
    return {time:r[0].time,eurOz:r[0].eurOz,usdOz:r[0].usdOz,src:r[0].src,intra:r[0].intra,hist:r[1].hist};
  });
}

function uf(){return unit==="g"?1/OZ:unit==="g21"?21/(24*OZ):1;}
function unitTitle(){return unit==="g"?"Ari 24K · 1 gram":unit==="g21"?"Ari 21K · 1 gram":"Ari (XAU) · 1 ons troy";}
function unitName(){return unit==="g"?"Gram 24K":unit==="g21"?"Gram 21K":"Ons";}

function chartSvg(pts){
  var W=600,H=220,pl=8,pr=8,pt=14,pb=26;
  var vs=pts.map(function(p){return p.v*uf();});
  var mn=Math.min.apply(null,vs),mx=Math.max.apply(null,vs);
  if(mx-mn<0.01){mx+=0.5;mn-=0.5;}
  var pad=(mx-mn)*0.1;mn-=pad;mx+=pad;
  var dec=(unit!=="oz"||(mx-mn)<20)?1:0;
  function x(i){return pl+(W-pl-pr)*(pts.length>1?i/(pts.length-1):0);}
  function y(v){return pt+(H-pt-pb)*(1-(v-mn)/(mx-mn));}
  var line=vs.map(function(v,i){return (i?"L":"M")+x(i).toFixed(1)+","+y(v).toFixed(1);}).join(" ");
  var area=line+" L"+x(vs.length-1).toFixed(1)+","+(H-pb)+" L"+x(0).toFixed(1)+","+(H-pb)+" Z";
  var col=vs[vs.length-1]>=vs[0]?"#12a150":"#e11d2e";
  var s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="Grafiku i çmimit të arit">';
  for(var g=0;g<4;g++){
    var gy=pt+(H-pt-pb)*g/3,gv=mx-(mx-mn)*g/3;
    s+='<line x1="'+pl+'" x2="'+(W-pr)+'" y1="'+gy+'" y2="'+gy+'" stroke="var(--line)" stroke-width="1"/>';
    s+='<text x="'+(W-pr)+'" y="'+(gy-3)+'" text-anchor="end" font-size="11" fill="var(--muted)">'+fmt(gv,dec)+'</text>';
  }
  s+='<path d="'+area+'" fill="'+col+'" opacity=".12"/>';
  s+='<path d="'+line+'" fill="none" stroke="'+col+'" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
  s+='<circle cx="'+x(vs.length-1)+'" cy="'+y(vs[vs.length-1])+'" r="4" fill="'+col+'"/>';
  function dl(p){
    if(p.l)return p.l;
    var q=p.d.split("-");return q[2]+"/"+q[1];
  }
  s+='<text x="'+pl+'" y="'+(H-8)+'" font-size="11" fill="var(--muted)">'+dl(pts[0])+'</text>';
  s+='<text x="'+(W-pr)+'" y="'+(H-8)+'" text-anchor="end" font-size="11" fill="var(--muted)">'+dl(pts[pts.length-1])+'</text>';
  return s+'</svg>';
}

function seriesFor(){
  var now=Date.now();
  if(range===1){
    var a=(data.intra||[]).filter(function(p){return now-p.t<=24*3600e3;}).map(function(p){return {l:hhmm(p.t),v:p.v};});
    a.push({l:"tani",v:data.eurOz});
    return a;
  }
  var h=data.hist.slice(-range);
  h=h.concat([{d:new Date().toISOString().slice(0,10),v:data.eurOz}]);
  return h;
}

function paint(box){
  var g24=data.eurOz/OZ;
  var pts=seriesFor();
  var chartHtml,chgHtml="";
  var label=range===1?"24 orët e fundit":range+" ditët e fundit";

  if(pts.length<2){
    var why=data.intra===null
      ?'Skedari gold.json nuk u gjet. Nise workflow-n te GitHub Actions dhe sigurohu që gold.json është në repo.'
      :'Pikat orare po mblidhen. Shfaqen sapo të ekzekutohet përditësimi tjetër.';
    chartHtml='<div class="gold-sub" style="padding:24px 0;text-align:center">'+why+'</div>';
  }else{
    var chg=(pts[pts.length-1].v-pts[0].v)/pts[0].v*100;
    var dv=(pts[pts.length-1].v-pts[0].v)*uf();
    var cls=chg>=0?'gold-up':'gold-down',sg=chg>=0?'+':'';
    chartHtml='<div class="gold-chart">'+chartSvg(pts)+'</div>';
    chgHtml='<div class="gold-sub">'+unitName()+', '+label+': <b class="'+cls+'">'+sg+fmt(dv,2)+' € ('+sg+fmt(chg,2)+'%)</b></div>';
  }

  var lira=7.2*21/24*g24;

  box.innerHTML=
  '<div class="gold-box">'+
    '<div class="gold-sub">'+unitTitle()+'</div>'+
    '<div class="gold-big">'+eur(data.eurOz*uf())+' <span style="font-size:16px;font-weight:500;color:var(--muted)">($'+fmt(data.usdOz*uf())+')</span></div>'+
    '<div class="gold-sub">'+(data.src==="live"?"live":data.src==="live-d"?"live · kurs ditor":"kurs ditor")+' · '+hhmm(data.time)+'</div>'+
    '<div class="gold-tabs">'+
      [["g21","Gram 21K"],["g","Gram 24K"],["oz","Ons"]].map(function(t){
        return '<button class="gold-tab'+(unit===t[0]?' on':'')+'" data-u="'+t[0]+'" type="button">'+t[1]+'</button>';
      }).join("")+
    '</div>'+
    chartHtml+chgHtml+
    '<div class="gold-tabs">'+
      [[1,"24 orë"],[7,"7 ditë"],[30,"30 ditë"]].map(function(t){
        return '<button class="gold-tab'+(range===t[0]?' on':'')+'" data-r="'+t[0]+'" type="button">'+t[1]+'</button>';
      }).join("")+
    '</div>'+
  '</div>'+

  '<div class="gold-box">'+
    '<div class="gold-row"><span>🪙 Çmimi i lirës<br><small class="gold-sub">7.2 g × 21K</small></span><b>'+eur(lira)+'</b></div>'+
  '</div>'+

  '<div class="gold-box">'+
    '<div class="gold-row"><b>Llogarit arin</b><button class="gold-btn" id="useLira" type="button">Lira</button></div>'+
    '<div class="gold-fields">'+
      '<label>Pesha (gram)<input id="gW" type="number" inputmode="decimal" min="0" step="0.01" value="7.2"></label>'+
      '<label>Karatët<select id="gK">'+
        [8,9,10,14,18,21,22,24].map(function(k){return '<option value="'+k+'"'+(k===21?' selected':'')+'>'+k+'K</option>';}).join("")+
      '</select></label>'+
    '</div>'+
    '<div class="gold-sub" id="gPer"></div>'+
    '<div class="gold-total" id="gTot"></div>'+
  '</div>';

  function calc(){
    var w=parseFloat(String(document.getElementById("gW").value).replace(",","."))||0;
    var k=parseInt(document.getElementById("gK").value,10);
    var per=g24*k/24;
    document.getElementById("gPer").textContent=eur(per)+" për gram "+k+"K";
    document.getElementById("gTot").textContent=eur(per*w);
  }
  document.getElementById("gW").addEventListener("input",calc);
  document.getElementById("gK").addEventListener("change",calc);
  document.getElementById("useLira").addEventListener("click",function(){
    document.getElementById("gW").value="7.2";
    document.getElementById("gK").value="21";
    calc();
  });
  [].forEach.call(box.querySelectorAll(".gold-tab"),function(b){
    b.addEventListener("click",function(){
      if(b.dataset.u)unit=b.dataset.u;
      else range=parseInt(b.dataset.r,10);
      repaint();
    });
  });
  calc();
}

/* Rivizato pa humbur vlerat e llogaritësit */
function repaint(){
  var box=target;
  if(!box||!data||!active)return;
  var wEl=document.getElementById("gW"),kEl=document.getElementById("gK");
  var w=wEl?wEl.value:null,k=kEl?kEl.value:null;
  paint(box);
  if(w!==null){
    document.getElementById("gW").value=w;
    document.getElementById("gK").value=k;
    document.getElementById("gW").dispatchEvent(new Event("input"));
  }
}

/* Ndalon rifreskimin kur mbyllet dritarja e arit */
window.stopGold=function(){
  active=false;
  run++;
  target=null;
  if(timer){clearInterval(timer);timer=null;}
};

/* Vizaton arin brenda një elementi (dritarja modale) */
window.renderGold=function(el){
  if(!el)return;
  if(timer){clearInterval(timer);timer=null;}
  active=true;
  range=30;unit="g21"; /* çdo hapje nis me 30 ditë dhe gram 21K */
  target=el;
  var my=++run;

  if(data){
    paint(el); /* shfaq menjëherë të dhënat e fundit, pastaj rifresko */
  }else{
    el.innerHTML='<div class="empty" style="display:block">Duke ngarkuar çmimin e arit…</div>';
  }

  loadData().then(function(d){
    if(!active||my!==run)return;
    data=d;
    if(data&&document.getElementById("gW"))repaint();
    else paint(el);
  }).catch(function(){
    if(!active||my!==run||data)return;
    el.innerHTML='<div class="empty" style="display:block">Nuk u ngarkua çmimi i arit. Provo përsëri pas pak.</div>';
  });

  /* Rifreskim automatik çdo minutë sa kohë është e hapur dritarja */
  timer=setInterval(function(){
    if(!active||my!==run){clearInterval(timer);timer=null;return;}
    if(document.hidden||!data)return;
    var ae=document.activeElement;
    if(ae&&(ae.id==='gW'||ae.id==='gK'))return;
    try{localStorage.removeItem(CK);}catch(e){}
    loadData().then(function(d){
      if(!active||my!==run)return;
      data=d;
      repaint();
    }).catch(function(){});
  },PRICE_TTL);
};
})();
