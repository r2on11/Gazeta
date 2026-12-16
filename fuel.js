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
".fuel-up{color:#e11d2e}.fuel-down{color:#12a150}";
document.head.appendChild(st);

function fmt(n){
  try{return n.toLocaleString("sq-AL",{minimumFractionDigits:2,maximumFractionDigits:2});}
  catch(e){return n.toFixed(2);}
}
function eur(n){return n==null?"–":fmt(n)+" €";}

/* Korrigjimi i çmimit (në euro): zbritet nga çmimi i burimit */
var ADJ={nafta:0.05,dizelPremium:0.04};
function adj(v,k){return v==null?null:Math.round((v-(ADJ[k]||0))*100)/100;}

function change(cur,prev){
  if(cur==null||prev==null)return "";
  var d=Math.round((cur-prev)*100);
  if(!d)return ' <small class="fuel-sub">pa ndryshim</small>';
  return ' <small class="'+(d>0?'fuel-up':'fuel-down')+'">'+(d>0?'▲ +':'▼ ')+d+' cent</small>';
}

window.renderFuel=function(){
  var main=document.getElementById("main");
  main.innerHTML='<h2>Karburantet</h2><div id="fuelBox"><div class="empty" style="display:block">Duke ngarkuar çmimet…</div></div>';

  fetch("derivatet.json?t="+Date.now())
    .then(function(r){if(!r.ok)throw new Error("HTTP "+r.status);return r.json();})
    .then(function(d){
      if(filter!=="NF")return;
      var h=d.history||[],prev=h.length>1?h[h.length-2]:null;

      /* zbrit 5 cent nafta, 4 cent dizel premium (edhe te historiku) */
      d.nafta=adj(d.nafta,"nafta");
      d.dizelPremium=adj(d.dizelPremium,"dizelPremium");
      if(prev){
        prev=Object.assign({},prev);
        prev.nafta=adj(prev.nafta,"nafta");
        prev.dizelPremium=adj(prev.dizelPremium,"dizelPremium");
      }

      var when=new Date(d.updated).toLocaleString("sq-AL",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",hour12:false});
      document.getElementById("fuelBox").innerHTML=
      '<div class="fuel-box">'+
        '<div class="fuel-sub">Nafta (dizel) · çmimi mesatar në Kosovë</div>'+
        '<div class="fuel-big">'+eur(d.nafta)+' <small class="fuel-sub">/ litër</small>'+change(d.nafta,prev&&prev.nafta)+'</div>'+
      '</div>'+
      '<div class="fuel-box">'+
        '<div class="fuel-row"><span>Benzina</span><b>'+eur(d.benzina)+change(d.benzina,prev&&prev.benzina)+'</b></div>'+
        '<div class="fuel-row"><span>Gazi (LPG)</span><b>'+eur(d.gazi)+'</b></div>'+
        (d.dizelPremium!=null?'<div class="fuel-row"><span>Dizel Premium</span><b>'+eur(d.dizelPremium)+change(d.dizelPremium,prev&&prev.dizelPremium)+'</b></div>':'')+
        (d.benzinePremium!=null?'<div class="fuel-row"><span>Benzinë Premium</span><b>'+eur(d.benzinePremium)+'</b></div>':'')+
      '</div>'+
      '<div class="fuel-sub">Burimi: <a href="https://naftasot.com" style="color:inherit">NaftaSot</a> · përditësuar '+when+'</div>';
    })
    .catch(function(){
      if(filter!=="NF")return;
      document.getElementById("fuelBox").innerHTML='<div class="empty" style="display:block">Nuk u gjet derivatet.json. Nise workflow-n te GitHub Actions.</div>';
    });
};
})();
