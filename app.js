const STORAGE_KEY = "raeeSantaElena.records.v1";
const FACTOR_KEY = "raeeSantaElena.factors.v1";
// CO₂ evitado por unidad (kg por equipo), según la tabla de la investigación del proyecto.
// Los tipos sin valor usan el factor general por kg (factors.co2).
const DEFAULT_UNIT_CO2 = { "Teléfono móvil": 0.75, "Televisor": 8, "Computadora portátil": 24, "CPU": 20, "Impresora": 1.6, "Placa electrónica": 15, "Otro": 3 };
const DEFAULT_FACTORS = { co2: 1.5, copper: 120, aluminum: 80, gold: 0.03, lithium: 15, unitCo2: DEFAULT_UNIT_CO2 };
const COLORS = { "Reutilización": "#16845b", "Reciclaje": "#3978c7", "Disposición final": "#d88b32" };
let records = loadRecords();
let factors = loadFactors();
let toastTimer;
const USERS_KEY = "raeeSantaElena.users.v1";
const SESSION_KEY = "raeeSantaElena.session.v1";
const ROLE_LABEL = { admin: "Administrador", operator: "Operador" };
let users = loadUsers();
let currentUser = null;
const isAdmin = () => currentUser?.role === "admin";

const $ = (id) => document.getElementById(id);
const fmt = (n, digits=2) => Number(n || 0).toLocaleString("es-EC", {minimumFractionDigits:digits, maximumFractionDigits:digits});
const today = () => new Date().toISOString().slice(0,10);
const monthNow = () => today().slice(0,7);
const escapeText = (value) => String(value ?? "");

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data.filter(r => r && typeof r === "object" && r.id && r.date && Number(r.weight) > 0) : [];
  } catch { return []; }
}
function loadFactors() {
  try { return mergeFactors(JSON.parse(localStorage.getItem(FACTOR_KEY) || "{}")); }
  catch { return mergeFactors({}); }
}
function mergeFactors(src) {
  const s = src && typeof src === "object" ? src : {};
  const unit = s.unitCo2 && typeof s.unitCo2 === "object" ? s.unitCo2 : {};
  return { ...DEFAULT_FACTORS, ...s, unitCo2: { ...DEFAULT_UNIT_CO2, ...unit } };
}
// CO₂ evitado de una entrega: unidades × factor del tipo; si no hay factor por unidad, kg × factor general.
function co2For(r) {
  const unit = factors.unitCo2 && factors.unitCo2[r.device];
  return typeof unit === "number" && Number.isFinite(unit) ? Number(r.quantity || 0) * unit : Number(r.weight || 0) * factors.co2;
}
function co2Avoided(items) { return items.filter(r => r.destination !== "Disposición final").reduce((s, r) => s + co2For(r), 0); }
function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  renderAll();
}
function showToast(message) {
  const el = $("toast"); el.textContent = message; el.classList.add("show");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}
function destinationClass(destination) {
  return destination === "Reutilización" ? "pill-reuse" : destination === "Reciclaje" ? "pill-recycle" : "pill-dispose";
}
function classify(condition, destination) {
  if (destination === "Reutilización" && condition === "Funcional") return "Reutilizable";
  if (destination === "Reutilización" && condition === "Reparable") return "Reparable para reutilización";
  if (destination === "Reciclaje") return "Aprovechamiento de materiales";
  if (destination === "Disposición final") return "Residuo para gestión especializada";
  if (condition === "Inservible") return "Requiere evaluación para tratamiento";
  return "Requiere revisión";
}
function monthRecords(month) { return records.filter(r => r.date.startsWith(month)); }
function sumWeight(items) { return items.reduce((sum, r) => sum + Number(r.weight), 0); }
function destinationTotals(items) {
  const result = { "Reutilización":0, "Reciclaje":0, "Disposición final":0 };
  items.forEach(r => { if (result[r.destination] !== undefined) result[r.destination] += Number(r.weight); });
  return result;
}
function percent(part, total) { return total ? part / total * 100 : 0; }
function safeCell(text) { return String(text ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }

function renderDashboard() {
  const month = $("dashboardMonth").value || monthNow();
  const items = monthRecords(month), total = sumWeight(items), dest = destinationTotals(items);
  $("kpiKg").textContent = `${fmt(total)} kg`;
  $("kpiDeliveries").textContent = `${items.length} ${items.length === 1 ? "entrega" : "entregas"}`;
  $("kpiReuse").textContent = `${fmt(percent(dest["Reutilización"],total),1)} %`;
  $("kpiRecycle").textContent = `${fmt(percent(dest["Reciclaje"],total),1)} %`;
  $("kpiDispose").textContent = `${fmt(percent(dest["Disposición final"],total),1)} %`;
  $("kpiReuseKg").textContent = `${fmt(dest["Reutilización"])} kg`;
  $("kpiRecycleKg").textContent = `${fmt(dest["Reciclaje"])} kg`;
  $("kpiDisposeKg").textContent = `${fmt(dest["Disposición final"])} kg`;
  $("kpiCo2").textContent = `${fmt(co2Avoided(items))} kg`;
  $("donutTotal").textContent = `${fmt(total)} kg`;
  const entries = Object.entries(dest);
  let start = 0;
  const segments = entries.map(([name,value]) => {
    const end = start + percent(value,total);
    const segment = `${COLORS[name]} ${start}% ${end}%`; start = end; return segment;
  });
  $("destinationDonut").style.background = total ? `conic-gradient(${segments.join(",")})` : "conic-gradient(#dce6df 0 100%)";
  $("destinationLegend").replaceChildren();
  entries.forEach(([name,value]) => {
    const line = document.createElement("div"); line.className = "legend-item";
    const dot = document.createElement("i"); dot.className = "legend-dot"; dot.style.background = COLORS[name];
    const label = document.createElement("span"); label.textContent = `${name}: ${fmt(value)} kg`;
    line.append(dot,label); $("destinationLegend").append(line);
  });
  const byDevice = {};
  items.forEach(r => byDevice[r.device] = (byDevice[r.device] || 0) + Number(r.weight));
  const sorted = Object.entries(byDevice).sort((a,b)=>b[1]-a[1]).slice(0,6);
  $("deviceBars").replaceChildren();
  if (!sorted.length) $("deviceBars").innerHTML = '<p class="empty-state">Aún no hay registros para este periodo.</p>';
  sorted.forEach(([name,value]) => {
    const row = document.createElement("div"); row.className = "bar-item";
    const label = document.createElement("span"); label.textContent = name;
    const track = document.createElement("div"); track.className = "bar-track";
    const fill = document.createElement("div"); fill.className = "bar-fill"; fill.style.width = `${total ? value / Math.max(...sorted.map(x=>x[1])) * 100 : 0}%`; track.append(fill);
    const val = document.createElement("span"); val.className = "bar-value"; val.textContent = `${fmt(value)} kg`;
    row.append(label,track,val); $("deviceBars").append(row);
  });
  const recent = [...items].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5);
  $("recentTable").replaceChildren();
  recent.forEach(r => {
    const tr = document.createElement("tr");
    [r.date,r.device,r.location,`${fmt(r.weight)} kg`,r.classification,r.destination].forEach((v,i)=>{
      const td=document.createElement("td");
      if(i===5){const pill=document.createElement("span");pill.className=`pill ${destinationClass(v)}`;pill.textContent=v;td.append(pill);}
      else td.textContent=v;
      tr.append(td);
    });
    $("recentTable").append(tr);
  });
  if (!recent.length) $("recentTable").innerHTML = '<tr><td colspan="6" class="empty-state">No hay entregas en este mes.</td></tr>';
}
function renderDeliveries() {
  const q = $("searchDeliveries").value.trim().toLowerCase(), destFilter = $("filterDestination").value;
  const filtered = [...records].sort((a,b)=>b.date.localeCompare(a.date)).filter(r =>
    (!destFilter || r.destination === destFilter) &&
    [r.device,r.location,r.id,r.classification].some(v=>String(v).toLowerCase().includes(q))
  );
  $("deliveriesTable").replaceChildren();
  filtered.forEach(r=>{
    const tr=document.createElement("tr");
    const vals=[r.date,r.device,r.quantity,`${fmt(r.weight)} kg`,r.condition,r.classification,r.location];
    vals.forEach(v=>{const td=document.createElement("td");td.textContent=v;tr.append(td);});
    const destTd=document.createElement("td"), pill=document.createElement("span");pill.className=`pill ${destinationClass(r.destination)}`;pill.textContent=r.destination;destTd.append(pill);tr.append(destTd);
    if(isAdmin()){
      const actions=document.createElement("td");
      const edit=document.createElement("button");edit.className="action-btn";edit.textContent="Editar";edit.addEventListener("click",()=>openEdit(r.id));
      const del=document.createElement("button");del.className="action-btn delete";del.textContent="Eliminar";del.addEventListener("click",()=>deleteRecord(r.id));
      actions.append(edit,del);tr.append(actions);
    }
    $("deliveriesTable").append(tr);
  });
  $("tableEmpty").classList.toggle("hidden",filtered.length>0);
}
function renderReport() {
  const items=monthRecords($("reportMonth").value||monthNow()), total=sumWeight(items), dest=destinationTotals(items);
  const recovered=dest["Reutilización"]+dest["Reciclaje"];
  const boxes=[
    ["Peso recolectado",`${fmt(total)} kg`],["Entregas",String(items.length)],
    ["CO₂ estimado evitado",`${fmt(co2Avoided(items))} kg`],
    ["Peso recuperado",`${fmt(recovered)} kg`]
  ];
  $("reportSummary").replaceChildren();
  boxes.forEach(([label,value])=>{const box=document.createElement("div");box.className="summary-box";const s=document.createElement("span");s.textContent=label;const b=document.createElement("strong");b.textContent=value;box.append(s,b);$("reportSummary").append(box);});
  renderReportBars("reportDestination",Object.entries(dest).map(([n,v])=>[n,percent(v,total),`${fmt(v)} kg`]));
  const device={};items.forEach(r=>device[r.device]=(device[r.device]||0)+Number(r.weight));
  renderReportBars("reportDevices",Object.entries(device).sort((a,b)=>b[1]-a[1]).map(([n,v])=>[n,percent(v,total),`${fmt(v)} kg`]));
}
function renderReportBars(id, rows) {
  const root=$(id);root.replaceChildren();
  if(!rows.length){root.innerHTML='<p class="empty-state">No hay información para mostrar.</p>';return;}
  rows.forEach(([name,pct,value])=>{
    const row=document.createElement("div");row.className="report-row";
    const top=document.createElement("div");top.className="report-row-top";
    const n=document.createElement("strong");n.textContent=name;const v=document.createElement("span");v.textContent=`${value} · ${fmt(pct,1)}%`;top.append(n,v);
    const track=document.createElement("div");track.className="report-track";const fill=document.createElement("div");fill.className="report-fill";fill.style.width=`${Math.min(100,pct)}%`;track.append(fill);row.append(top,track);root.append(row);
  });
}
function renderEco() {
  const recycled=records.filter(r=>r.destination==="Reciclaje").reduce((s,r)=>s+Number(r.weight),0);
  $("ecoCo2").textContent=`${fmt(co2Avoided(records))} kg`;
  $("ecoGold").textContent=`${fmt(recycled*factors.gold,3)} g`;
  $("ecoCopper").textContent=`${fmt(recycled*factors.copper)} g`;
  $("ecoAluminum").textContent=`${fmt(recycled*factors.aluminum)} g`;
  $("ecoLithium").textContent=`${fmt(recycled*factors.lithium)} g`;
}
function renderAll(){renderDashboard();renderDeliveries();renderReport();renderCharts();renderEco();renderUsers();}
function switchView(name) {
  if(name==="settings"&&!isAdmin())name="dashboard";
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id===`view-${name}`));
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===name));
  const titles={dashboard:"Panel general",deliveries:"Registro de entregas",reports:"Reportes mensuales",charts:"Gráficos mensuales",eco:"Impacto ecológico",settings:"Configuración"};
  $("pageTitle").textContent=titles[name]||"RAEE Santa Elena";
  $("sidebar").classList.remove("open");
}
function openNew() {
  $("deliveryForm").reset();$("editId").value="";$("date").value=today();$("dialogTitle").textContent="Registrar entrega";
  $("classificationPreview").textContent="La clasificación sugerida aparecerá al seleccionar el estado y destino.";
  $("deliveryDialog").showModal();
}
function openEdit(id) {
  if(!isAdmin())return;
  const r=records.find(x=>x.id===id);if(!r)return;
  $("editId").value=r.id;$("dialogTitle").textContent="Editar entrega";
  $("date").value=r.date;$("device").value=r.device;$("quantity").value=r.quantity;$("weight").value=r.weight;
  $("condition").value=r.condition;$("unused").value=r.unused;$("location").value=r.location;
  $("destination").value=r.destination;$("notes").value=r.notes||"";
  updateClassification();$("deliveryDialog").showModal();
}
function updateClassification(){
  const condition=$("condition").value,destination=$("destination").value;
  $("classificationPreview").textContent=condition&&destination?`Clasificación sugerida: ${classify(condition,destination)}.`:"Selecciona estado y destino para sugerir una clasificación.";
}
function deleteRecord(id){
  if(!isAdmin())return;
  if(!confirm("¿Seguro que deseas eliminar esta entrega?"))return;
  records=records.filter(r=>r.id!==id);persist();showToast("Entrega eliminada.");
}
$("deliveryForm").addEventListener("submit",e=>{
  e.preventDefault();
  const id=$("editId").value;
  if(id&&!isAdmin()){showToast("No tienes permiso para editar entregas.");return;}
  const previous=id?records.find(r=>r.id===id):null;
  const record={
    createdBy:previous?.createdBy||currentUser?.username||"",
    id:id|| (crypto.randomUUID?crypto.randomUUID():`${Date.now()}-${Math.random().toString(16).slice(2)}`),
    date:$("date").value,device:$("device").value,quantity:Number($("quantity").value),weight:Number($("weight").value),
    condition:$("condition").value,unused:$("unused").value,location:$("location").value.trim(),
    destination:$("destination").value,classification:classify($("condition").value,$("destination").value),notes:$("notes").value.trim()
  };
  if(!record.date||!record.device||!record.location||!record.destination||record.quantity<1||record.weight<=0){showToast("Revisa los campos obligatorios.");return;}
  if(id){const index=records.findIndex(r=>r.id===id);if(index>=0)records[index]=record;}
  else records.push(record);
  persist();$("deliveryDialog").close();showToast(id?"Entrega actualizada.":"Entrega registrada correctamente.");
});
function csvDownload(filename, rows) {
  const csv=rows.map(row=>row.map(v=>`"${String(v??"").replace(/"/g,'""')}"`).join(";")).join("\r\n");
  const blob=new Blob(["\ufeff"+csv],{type:"text/csv;charset=utf-8"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=filename;a.click();URL.revokeObjectURL(url);
}
function exportDeliveries(items=records,filename="entregas-raee.csv"){
  const header=["Fecha","Dispositivo","Cantidad","Peso kg","Estado","Tiempo en desuso","Ubicación","Clasificación","Destino","Observaciones","Registrado por"];
  csvDownload(filename,[header,...items.map(r=>[r.date,r.device,r.quantity,r.weight,r.condition,r.unused,r.location,r.classification,r.destination,r.notes||"",r.createdBy||""])]);
}
function exportReport(){
  const month=$("reportMonth").value||monthNow(),items=monthRecords(month),dest=destinationTotals(items),total=sumWeight(items);
  csvDownload(`reporte-raee-${month}.csv`,[
    ["Reporte mensual RAEE Santa Elena",month],["Indicador","Resultado"],
    ["Kg recolectados",total],["Entregas",items.length],
    ["Kg reutilizados",dest["Reutilización"]],["% reutilizado",percent(dest["Reutilización"],total)],
    ["Kg reciclados",dest["Reciclaje"]],["% reciclado",percent(dest["Reciclaje"],total)],
    ["Kg disposición final",dest["Disposición final"]],["% disposición final",percent(dest["Disposición final"],total)],
    ["CO2 estimado evitado (kg)",co2Avoided(items)],[],["Detalle de entregas"],["Fecha","Dispositivo","Cantidad","Peso kg","Ubicación","Destino"],
    ...items.map(r=>[r.date,r.device,r.quantity,r.weight,r.location,r.destination])
  ]);
}
function downloadJson(){
  if(!isAdmin())return;
  const payload={app:"RAEE Santa Elena",version:1,exportedAt:new Date().toISOString(),factors,records};
  const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=`respaldo-raee-${today()}.json`;a.click();URL.revokeObjectURL(url);
}
function renderUnitFactors(){
  const box=$("unitFactors");box.replaceChildren();
  [...$("device").options].map(o=>o.value).filter(Boolean).forEach(name=>{
    const label=document.createElement("label");label.textContent=name;
    const input=document.createElement("input");input.type="number";input.min="0";input.step="0.01";input.dataset.device=name;input.placeholder="Usa factor por kg";
    const v=factors.unitCo2&&factors.unitCo2[name];input.value=typeof v==="number"?v:"";
    label.append(input);box.append(label);
  });
}
function initSettings(){
  renderUnitFactors();
  $("factorCo2").value=factors.co2;$("factorCopper").value=factors.copper;$("factorAluminum").value=factors.aluminum;$("factorGold").value=factors.gold;$("factorLithium").value=factors.lithium;
}
document.querySelectorAll(".nav-link").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.view)));
document.querySelectorAll("[data-goto]").forEach(b=>b.addEventListener("click",()=>switchView(b.dataset.goto)));
$("quickAdd").addEventListener("click",openNew);$("newDelivery").addEventListener("click",openNew);
$("closeDialog").addEventListener("click",()=>$("deliveryDialog").close());$("cancelDialog").addEventListener("click",()=>$("deliveryDialog").close());
["condition","destination"].forEach(id=>$(id).addEventListener("change",updateClassification));
$("dashboardMonth").value=monthNow();$("reportMonth").value=monthNow();
$("dashboardMonth").addEventListener("change",renderDashboard);$("reportMonth").addEventListener("change",renderReport);
$("searchDeliveries").addEventListener("input",renderDeliveries);$("filterDestination").addEventListener("change",renderDeliveries);
$("exportCsv").addEventListener("click",()=>exportDeliveries());$("exportReport").addEventListener("click",exportReport);
$("backupJson").addEventListener("click",downloadJson);
$("importJson").addEventListener("change",async e=>{
  const file=e.target.files[0];if(!file)return;
  if(!isAdmin()){e.target.value="";return;}
  try{
    const data=JSON.parse(await file.text());
    if(!data||data.app!=="RAEE Santa Elena"||!Array.isArray(data.records))throw new Error("Formato no reconocido");
    const valid=data.records.every(r=>r&&r.id&&r.date&&r.device&&Number(r.weight)>0&&["Reutilización","Reciclaje","Disposición final"].includes(r.destination));
    if(!valid)throw new Error("El archivo contiene registros no válidos");
    if(!confirm(`Se importarán ${data.records.length} registros y se reemplazarán los actuales. ¿Continuar?`))return;
    records=data.records; if(data.factors)factors=mergeFactors(data.factors);
    localStorage.setItem(FACTOR_KEY,JSON.stringify(factors));persist();initSettings();showToast("Respaldo importado correctamente.");
  }catch(err){alert(`No se pudo importar el archivo: ${err.message}`);}
  finally{e.target.value="";}
});
$("factorForm").addEventListener("submit",e=>{
  e.preventDefault();
  if(!isAdmin())return;
  const unitCo2={};
  document.querySelectorAll("#unitFactors input").forEach(inp=>{unitCo2[inp.dataset.device]=inp.value===""?null:Number(inp.value);});
  const next={co2:Number($("factorCo2").value),copper:Number($("factorCopper").value),aluminum:Number($("factorAluminum").value),gold:Number($("factorGold").value),lithium:Number($("factorLithium").value),unitCo2};
  const scalars=[next.co2,next.copper,next.aluminum,next.gold,next.lithium,...Object.values(unitCo2).filter(v=>v!==null)];
  if(scalars.some(v=>!Number.isFinite(v)||v<0)){showToast("Los factores deben ser números positivos.");return;}
  factors=next;
  localStorage.setItem(FACTOR_KEY,JSON.stringify(factors));renderAll();showToast("Factores actualizados.");
});
$("resetFactors").addEventListener("click",()=>{if(!isAdmin())return;factors=mergeFactors({});localStorage.setItem(FACTOR_KEY,JSON.stringify(factors));initSettings();renderAll();showToast("Factores de ejemplo restablecidos.");});
$("clearData").addEventListener("click",()=>{if(!isAdmin())return;if(confirm("Esto eliminará permanentemente todos los registros de este navegador. ¿Continuar?")){records=[];persist();showToast("Se eliminaron todos los registros.");}});
$("menuToggle").addEventListener("click",()=>$("sidebar").classList.toggle("open"));

/* ================= GRÁFICOS ================= */
const MONTHS = ["Ene","Feb","Mar","Abr","May","Jun","Jul","Ago","Sep","Oct","Nov","Dic"];
const MONTHS_LONG = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const CONDITION_COLORS = { "Funcional": "#16845b", "Reparable": "#3978c7", "Daño parcial": "#d88b32", "Inservible": "#c84b4b" };
const SVG_NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, text) {
  const el = document.createElementNS(SVG_NS, tag);
  Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  if (text !== undefined) el.textContent = text;
  return el;
}
function niceMax(v) {
  if (!(v > 0)) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}
function chartEmpty(root) {
  const p = document.createElement("p"); p.className = "empty-state"; p.textContent = "No hay datos para el periodo seleccionado.";
  root.replaceChildren(p);
}
function chartBase(max, count, { W = 600, integer = false } = {}) {
  const H = 240, m = { l: 48, r: 12, t: 12, b: 28 }, pw = W - m.l - m.r, ph = H - m.t - m.b;
  const s = svg("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img" });
  const steps = 4, top = integer ? Math.max(4, Math.ceil(max / steps) * steps) : niceMax(max);
  for (let i = 0; i <= steps; i++) {
    const y = m.t + ph - ph * i / steps;
    s.append(svg("line", { x1: m.l, x2: W - m.r, y1: y, y2: y, class: i ? "ch-grid" : "ch-base" }));
    s.append(svg("text", { x: m.l - 6, y: y + 3, "text-anchor": "end", class: "ch-tick" }, Number((top * i / steps).toFixed(2)).toLocaleString("es-EC")));
  }
  const step = pw / count;
  return { s, m, W, H, step, y: v => m.t + ph - ph * v / top, cx: i => m.l + step * i + step / 2 };
}
function drawBars(rootId, labels, series, { unit = "kg", labelEvery = 1, digits = 2, width = 600, integer = false } = {}) {
  const root = $(rootId);
  const totals = labels.map((_, i) => series.reduce((s, x) => s + x.values[i], 0));
  const max = Math.max(...totals);
  if (!(max > 0)) return chartEmpty(root);
  const c = chartBase(max, labels.length, { W: width, integer }), bw = Math.min(36, c.step * 0.62);
  labels.forEach((lab, i) => {
    let acc = 0;
    series.forEach(sr => {
      const v = sr.values[i]; if (!(v > 0)) return;
      const y1 = c.y(acc + v), y0 = c.y(acc); acc += v;
      const rect = svg("rect", { x: c.cx(i) - bw / 2, y: y1, width: bw, height: Math.max(0, y0 - y1), fill: sr.color, rx: series.length === 1 ? 2 : 0 });
      rect.append(svg("title", {}, `${lab}: ${sr.name} ${fmt(v, digits)} ${unit}`));
      c.s.append(rect);
    });
    if (i % labelEvery === 0) c.s.append(svg("text", { x: c.cx(i), y: c.H - 10, "text-anchor": "middle", class: "ch-tick" }, lab));
  });
  root.replaceChildren(c.s);
}
function drawLine(rootId, labels, values, color, unit) {
  const root = $(rootId), max = Math.max(...values);
  if (!(max > 0)) return chartEmpty(root);
  const c = chartBase(max, labels.length);
  const pts = values.map((v, i) => [c.cx(i), c.y(v)]);
  const base = c.y(0);
  c.s.append(svg("path", { d: `M${pts[0][0]},${base} ` + pts.map(p => `L${p[0]},${p[1]}`).join(" ") + ` L${pts[pts.length - 1][0]},${base} Z`, fill: color, opacity: ".12" }));
  c.s.append(svg("polyline", { points: pts.map(p => p.join(",")).join(" "), fill: "none", stroke: color, "stroke-width": 2.5, "stroke-linejoin": "round", "stroke-linecap": "round" }));
  pts.forEach(([x, y], i) => {
    const dot = svg("circle", { cx: x, cy: y, r: 4, fill: "#fff", stroke: color, "stroke-width": 2 });
    dot.append(svg("title", {}, `${labels[i]}: ${fmt(values[i])} ${unit}`));
    c.s.append(dot);
    c.s.append(svg("text", { x, y: c.H - 10, "text-anchor": "middle", class: "ch-tick" }, labels[i]));
  });
  root.replaceChildren(c.s);
}
function fillLegend(id, items) {
  const box = $(id); box.replaceChildren();
  items.forEach(([name, color, text]) => {
    const line = document.createElement("div"); line.className = "legend-item";
    const dot = document.createElement("i"); dot.className = "legend-dot"; dot.style.background = color;
    const label = document.createElement("span"); label.textContent = text || name;
    line.append(dot, label); box.append(line);
  });
}
function syncChartYears() {
  const sel = $("chartsYear"), thisYear = new Date().getFullYear();
  const years = new Set([thisYear, ...records.map(r => Number(r.date.slice(0, 4))).filter(Number.isFinite)]);
  const list = [...years].sort((a, b) => b - a), previous = sel.value;
  if (sel.options.length !== list.length || [...sel.options].some((o, i) => o.value !== String(list[i]))) {
    sel.replaceChildren(...list.map(y => { const o = document.createElement("option"); o.value = y; o.textContent = y; return o; }));
    sel.value = list.includes(Number(previous)) ? previous : String(thisYear);
  }
}
function renderCharts() {
  syncChartYears();
  const year = $("chartsYear").value, items = records.filter(r => r.date.startsWith(year + "-"));
  const monthIdx = r => Number(r.date.slice(5, 7)) - 1;
  const kg = Array(12).fill(0), co2 = Array(12).fill(0);
  const dest = { "Reutilización": Array(12).fill(0), "Reciclaje": Array(12).fill(0), "Disposición final": Array(12).fill(0) };
  items.forEach(r => {
    const m = monthIdx(r), w = Number(r.weight);
    if (m < 0 || m > 11) return;
    kg[m] += w;
    if (dest[r.destination]) dest[r.destination][m] += w;
    if (r.destination !== "Disposición final") co2[m] += co2For(r);
  });
  // Resumen del año
  const total = kg.reduce((a, b) => a + b, 0);
  const recovered = dest["Reutilización"].reduce((a, b) => a + b, 0) + dest["Reciclaje"].reduce((a, b) => a + b, 0);
  const best = kg.indexOf(Math.max(...kg));
  const boxes = [["Kg en el año", `${fmt(total)} kg`], ["Entregas en el año", String(items.length)], ["Mes con más kg", total ? `${MONTHS_LONG[best]} · ${fmt(kg[best])} kg` : "—"], ["Aprovechado (reutil. + reciclaje)", `${fmt(percent(recovered, total), 1)} %`]];
  $("chartsSummary").replaceChildren();
  boxes.forEach(([label, value]) => {
    const box = document.createElement("div"); box.className = "summary-box";
    const s = document.createElement("span"); s.textContent = label;
    const b = document.createElement("strong"); b.textContent = value; box.append(s, b); $("chartsSummary").append(box);
  });
  // 1. Kg por mes
  drawBars("chartKgMonth", MONTHS, [{ name: "Recolectado", color: COLORS["Reutilización"], values: kg }]);
  // 2. Destino por mes (apilado)
  drawBars("chartDestMonth", MONTHS, Object.keys(dest).map(name => ({ name, color: COLORS[name], values: dest[name] })));
  fillLegend("chartDestLegend", Object.keys(dest).map(name => [name, COLORS[name]]));
  // 3. CO2 por mes
  drawLine("chartCo2Month", MONTHS, co2, "#8263c7", "kg CO₂");
  // 4. Entregas por día del mes
  const month = Number($("chartsDayMonth").value);
  const days = new Date(Number(year), month + 1, 0).getDate();
  const perDay = Array(days).fill(0);
  items.forEach(r => { if (monthIdx(r) === month) { const d = Number(r.date.slice(8, 10)); if (d >= 1 && d <= days) perDay[d - 1]++; } });
  drawBars("chartDays", perDay.map((_, i) => String(i + 1)), [{ name: "Entregas", color: COLORS["Reciclaje"], values: perDay }], { unit: "entregas", labelEvery: 1, digits: 0, width: 1200, integer: true });
  // 5. Estado de los equipos (por unidades)
  const cond = Object.fromEntries(Object.keys(CONDITION_COLORS).map(k => [k, 0]));
  items.forEach(r => { if (cond[r.condition] !== undefined) cond[r.condition] += Number(r.quantity) || 0; });
  const units = Object.values(cond).reduce((a, b) => a + b, 0);
  let start = 0;
  const segs = Object.entries(cond).map(([name, v]) => { const end = start + percent(v, units); const s = `${CONDITION_COLORS[name]} ${start}% ${end}%`; start = end; return s; });
  $("conditionDonut").style.background = units ? `conic-gradient(${segs.join(",")})` : "conic-gradient(#dce6df 0 100%)";
  $("conditionTotal").textContent = String(units);
  fillLegend("conditionLegend", Object.entries(cond).map(([name, v]) => [name, CONDITION_COLORS[name], `${name}: ${v} (${fmt(percent(v, units), 1)} %)`]));
}
function initChartControls() {
  $("chartsDayMonth").replaceChildren(...MONTHS_LONG.map((m, i) => { const o = document.createElement("option"); o.value = i; o.textContent = m; return o; }));
  $("chartsDayMonth").value = String(new Date().getMonth());
  $("chartsYear").addEventListener("change", renderCharts);
  $("chartsDayMonth").addEventListener("change", renderCharts);
}

/* ================= USUARIOS Y ACCESO ================= */
function loadUsers() {
  try {
    const data = JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
    return Array.isArray(data) ? data.filter(u => u && u.username && u.hash && u.salt && ROLE_LABEL[u.role]) : [];
  } catch { return []; }
}
function saveUsers() { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }
const toHex = (bytes) => Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
function newSalt() { const a = new Uint8Array(16); crypto.getRandomValues(a); return toHex(a); }
async function hashPassword(password, salt) {
  const enc = new TextEncoder();
  if (window.crypto && crypto.subtle) {
    const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 100000, hash: "SHA-256" }, key, 256);
    return toHex(new Uint8Array(bits));
  }
  // Respaldo muy básico para navegadores sin Web Crypto (no usar en producción).
  let h = 5381; for (const b of enc.encode(salt + ":" + password)) h = ((h << 5) + h + b) >>> 0;
  return "basic-" + h.toString(16);
}
const validUsername = (u) => /^[A-Za-z0-9._-]{3,20}$/.test(u);
const findUser = (name) => users.find(u => u.username.toLowerCase() === String(name).trim().toLowerCase());
async function makeUser(username, password, role) {
  const salt = newSalt();
  return { username: username.trim(), role, salt, hash: await hashPassword(password, salt), createdAt: new Date().toISOString() };
}
function showAuth() {
  const first = users.length === 0;
  $("setupForm").classList.toggle("hidden", !first);
  $("loginForm").classList.toggle("hidden", first);
  $("authScreen").classList.remove("hidden");
  setTimeout(() => (first ? $("setupUser") : $("loginUser")).focus(), 0);
}
function startSession(user) {
  currentUser = user;
  try { sessionStorage.setItem(SESSION_KEY, user.username); } catch {}
  document.body.dataset.role = user.role;
  $("userName").textContent = user.username;
  $("userRole").textContent = ROLE_LABEL[user.role];
  $("userAvatar").textContent = user.username.charAt(0);
  document.body.classList.remove("locked");
  switchView("dashboard");
  renderAll();
}
function logout() {
  try { sessionStorage.removeItem(SESSION_KEY); } catch {}
  ["deliveryDialog", "passwordDialog"].forEach(id => { if ($(id).open) $(id).close(); });
  currentUser = null;
  delete document.body.dataset.role;
  document.body.classList.add("locked");
  ["loginForm", "setupForm"].forEach(id => $(id).reset());
  $("loginError").textContent = "";
  showAuth();
}
$("setupForm").addEventListener("submit", async e => {
  e.preventDefault();
  const name = $("setupUser").value.trim(), p1 = $("setupPass").value, p2 = $("setupPass2").value, err = $("setupError");
  err.textContent = "";
  if (!validUsername(name)) { err.textContent = "Usuario de 3 a 20 caracteres: letras, números, punto, guion o guion bajo."; return; }
  if (p1.length < 6) { err.textContent = "La contraseña debe tener al menos 6 caracteres."; return; }
  if (p1 !== p2) { err.textContent = "Las contraseñas no coinciden."; return; }
  users = [await makeUser(name, p1, "admin")]; saveUsers();
  $("setupForm").reset(); startSession(users[0]);
});
let failedLogins = 0, lockedUntil = 0;
$("loginForm").addEventListener("submit", async e => {
  e.preventDefault();
  const err = $("loginError"), wait = Math.ceil((lockedUntil - Date.now()) / 1000);
  if (wait > 0) { err.textContent = `Demasiados intentos. Espera ${wait} s.`; return; }
  const user = findUser($("loginUser").value);
  const ok = user && (await hashPassword($("loginPass").value, user.salt)) === user.hash;
  if (!ok) {
    failedLogins++;
    if (failedLogins >= 5) { failedLogins = 0; lockedUntil = Date.now() + 30000; err.textContent = "Demasiados intentos. Espera 30 s."; }
    else err.textContent = "Usuario o contraseña incorrectos.";
    $("loginPass").value = ""; return;
  }
  failedLogins = 0; err.textContent = ""; $("loginForm").reset(); startSession(user);
});
$("logoutBtn").addEventListener("click", logout);

function openPasswordDialog(username) {
  const own = username === currentUser.username;
  $("passwordForm").reset(); $("passwordError").textContent = "";
  $("passwordTarget").value = username;
  $("passwordTitle").textContent = own ? "Cambiar mi contraseña" : `Cambiar contraseña de ${username}`;
  $("currentPassWrap").classList.toggle("hidden", !own);
  $("currentPass").required = own;
  $("passwordDialog").showModal();
}
$("changeOwnPassword").addEventListener("click", () => openPasswordDialog(currentUser.username));
$("closePassword").addEventListener("click", () => $("passwordDialog").close());
$("cancelPassword").addEventListener("click", () => $("passwordDialog").close());
$("passwordForm").addEventListener("submit", async e => {
  e.preventDefault();
  const target = users.find(u => u.username === $("passwordTarget").value), err = $("passwordError");
  const p1 = $("changePass").value, p2 = $("changePass2").value;
  if (!target || (target.username !== currentUser.username && !isAdmin())) { err.textContent = "No tienes permiso para esta acción."; return; }
  if (target.username === currentUser.username && (await hashPassword($("currentPass").value, target.salt)) !== target.hash) { err.textContent = "La contraseña actual no es correcta."; return; }
  if (p1.length < 6) { err.textContent = "La contraseña debe tener al menos 6 caracteres."; return; }
  if (p1 !== p2) { err.textContent = "Las contraseñas no coinciden."; return; }
  target.salt = newSalt(); target.hash = await hashPassword(p1, target.salt); saveUsers();
  $("passwordDialog").close(); showToast("Contraseña actualizada.");
});

function renderUsers() {
  const box = $("usersList"); if (!box) return;
  box.replaceChildren();
  if (!isAdmin()) return;
  users.forEach(u => {
    const row = document.createElement("div"); row.className = "user-row";
    const who = document.createElement("div"); who.className = "who";
    const name = document.createElement("strong"); name.textContent = u.username;
    const pill = document.createElement("span"); pill.className = "pill"; pill.textContent = ROLE_LABEL[u.role];
    who.append(name, pill);
    const actions = document.createElement("div");
    const pw = document.createElement("button"); pw.className = "action-btn"; pw.textContent = "Cambiar clave"; pw.addEventListener("click", () => openPasswordDialog(u.username));
    actions.append(pw);
    if (u.role !== "admin") {
      const del = document.createElement("button"); del.className = "action-btn delete"; del.textContent = "Eliminar";
      del.addEventListener("click", () => {
        if (!confirm(`¿Eliminar al operador «${u.username}»? Sus entregas ya registradas se conservan.`)) return;
        users = users.filter(x => x.username !== u.username); saveUsers(); renderUsers(); showToast("Operador eliminado.");
      });
      actions.append(del);
    }
    row.append(who, actions); box.append(row);
  });
}
$("userForm").addEventListener("submit", async e => {
  e.preventDefault();
  if (!isAdmin()) return;
  const name = $("newUser").value.trim(), pass = $("newPass").value;
  if (!validUsername(name)) { showToast("Usuario de 3 a 20 caracteres: letras, números, . _ -"); return; }
  if (findUser(name)) { showToast("Ese usuario ya existe."); return; }
  if (pass.length < 6) { showToast("La contraseña debe tener al menos 6 caracteres."); return; }
  users.push(await makeUser(name, pass, "operator")); saveUsers();
  $("userForm").reset(); renderUsers(); showToast("Operador creado.");
});

function initAuth() {
  let saved = null;
  try { saved = sessionStorage.getItem(SESSION_KEY); } catch {}
  const user = saved && findUser(saved);
  if (user) startSession(user); else showAuth();
}

initChartControls();
initSettings();renderAll();initAuth();
