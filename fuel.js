/* Karburantet: çmimet mesatare nga derivatet.json (e mbush GitHub Action nga NaftaSot) */
(function(){
var st=document.createElement("style");
st.textContent=
".fuel-big{font-size:30px;font-weight:700;line-height:1.1}"+
".fuel-sub{font-size:13px;color:var(--muted);margin-top:4px}"+
".fuel-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:12px;box-shadow:0 1px 2px rgba(0,0,0,.04)}"+
".fuel-row{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:15px;padding:8px 0;border-top:1px solid var(--line)}"+
".fuel-row:first-of-type{border-top:0}"+
".fuel-row b{font-size:17px}"+
".fuel-up{color:#12a150;font-weight:600}"+
".fuel-down{color:#e11d2e;font-weight:600}"+
".fuel-arrow{display:inline-block;line-height:1;font-size:13px}"+
".fuel-arrow-up{transform:translateY(-2px)}"+
".fuel-arrow-down{transform:translateX(-1px)}";
document.head.appendChild(st);

function num(v){
  if(v==null)return null;
  var n=typeof v==="string"?parseFloat(v.replace(",",".")):Number(v);
  return isNaN(n)?null:n;
}
function fmt(n){
  var x=num(n);
  if(x==null)return "–";
  try{return x.toLocaleString("sq-AL",{minimumFractionDigits:2,maximumFractionDigits:2});}
  catch(e){return x.toFixed(2);}
}
function eur(n){return n==null?"–":fmt(n)+" €";}

function change(cur, prev, allowArrow){
  var c=num(cur),p=num(prev);
  if(c==null||p==null)return "";
  var d=Math.round((c-p)*100);
  if(!d)return ' <small class="fuel-sub">pa ndryshim</small>';
  if(!allowArrow)return ' <small class="fuel-sub">'+(d>0?'+'+d:d)+' cent</small>';
  if(d>0){
    return ' <small class="fuel-up"><span class="fuel-arrow fuel-arrow-up">↑</span> +' + d + ' cent</small>';
  }
  return ' <small class="fuel-down"><span class="fuel-arrow fuel-arrow-down">←</span> ' + d + ' cent</small>';
}

window.renderFuel=function(){
  var main=document.getElementById("main");
  main.innerHTML='<h2>Karburantet</h2><div id="fuelBox"><div class="empty" style="display:block">Duke ngarkuar çmimet…</div></div>';

  fetch("derivatet.json?t="+Date.now())
    .then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();})
    .then(function(d){
      if(typeof filter!=="undefined"&&filter!=="NF")return;
      var h=Array.isArray(d.history)?d.history:[],prev=h.length>1?h[h.length-2]:null;

      var when=new Date(d.updated).toLocaleString("sq-AL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false});
      document.getElementById("fuelBox").innerHTML=
      '<div class="fuel-box">'+
        '<div class="fuel-sub">Nafta (dizel) · çmimi mesatar në Kosovë</div>'+
        '<div class="fuel-big">'+eur(d.nafta)+' <small class="fuel-sub">/ litër</small>'+change(d.nafta,prev&&prev.nafta,true)+'</div>'+
      '</div>'+
      '<div class="fuel-box">'+
        '<div class="fuel-row"><span>Benzina</span><b>'+eur(d.benzina)+change(d.benzina,prev&&prev.benzina,true)+'</b></div>'+
        '<div class="fuel-row"><span>Gazi (LPG)</span><b>'+eur(d.gazi)+'</b></div>'+
        (d.dizelPremium!=null?'<div class="fuel-row"><span>Dizel Premium</span><b>'+eur(d.dizelPremium)+'</b></div>':'')+
        (d.benzinePremium!=null?'<div class="fuel-row"><span>Benzinë Premium</span><b>'+eur(d.benzinePremium)+'</b></div>':'')+
      '</div>'+
      '<div class="fuel-sub">Burimi: <a href="https://naftasot.com" style="color:inherit">NaftaSot</a> · përditësuar '+when+'</div>';
    })
    .catch(function(){
      if(typeof filter!=="undefined"&&filter!=="NF")return;
      document.getElementById("fuelBox").innerHTML='<div class="empty" style="display:block">Nuk u gjet derivatet.json. Nise workflow-n te GitHub Actions.</div>';
    });
};
})();
