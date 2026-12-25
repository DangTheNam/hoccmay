const scenarios = [
  { name: "Sach", status: "TOT", tot: 100, bad: 0, values: [["PM10","21.6 ug/m3"],["PM2.5","21.5 ug/m3"],["CO","835 ug/m3"],["NO2","15.4 ug/m3"],["SO2","23.1 ug/m3"],["Ozone","36 ug/m3"],["AQI","74"],["Gio","8h"]] },
  { name: "Can nguong", status: "TOT", tot: 91.3, bad: 8.7, values: [["PM10","37.1 ug/m3"],["PM2.5","36.1 ug/m3"],["CO","964 ug/m3"],["NO2","19.6 ug/m3"],["SO2","22.4 ug/m3"],["Ozone","84 ug/m3"],["AQI","102"],["Gio","13h"]] },
  { name: "O nhiem", status: "XAU", tot: 0, bad: 100, values: [["PM10","128.1 ug/m3"],["PM2.5","128.1 ug/m3"],["CO","1259 ug/m3"],["NO2","86.8 ug/m3"],["SO2","53.2 ug/m3"],["Ozone","30 ug/m3"],["AQI","204"],["Gio","21h"]] }
];

function setView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.remove("active"));
  document.getElementById(view).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const titles = { overview:"Tong quan AQI", forecast:"Du bao AQI", analysis:"Phan tich mo hinh", history:"Lich su du lieu" };
  document.getElementById("pageTitle").textContent = titles[view];
  if (view === "overview") requestAnimationFrame(drawTrendChart);
}

document.querySelectorAll(".nav-item").forEach(btn => btn.addEventListener("click", () => setView(btn.dataset.view)));
document.querySelectorAll("[data-view-target]").forEach(btn => btn.addEventListener("click", () => setView(btn.dataset.viewTarget)));

function drawTrendChart() {
  const canvas = document.getElementById("trendChart");
  if (!canvas || !canvas.offsetWidth) return;
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext("2d"); ctx.scale(dpr,dpr);
  const w = rect.width, h = rect.height, pad = { l:42, r:18, t:18, b:38 };
  const actual = [152,156,154,150,138,127,120,136,131,105,84,81,74,77,79,83,84,87,129,171,185,185,182,183,184,184,189,195,192,181,161,154,190,182,165,127,110,108,109,113,113,120,131,151,155,153,153,155,158,159,159,158,157,157,158,158,164,163,161,154,142,125,122,114,105,96,93,93,109,96,91,91,93,94,95,97,98,99,99,99,107,97,86,84,77,75,76,76,75,75,80,108,97,94,99,112,128,148,155,154,144,119,80,62,55,53,54,53,54,56,59,61,63,65,87,86,85,84,87,88];
  const predicted = actual.map((v,i) => i === 10 ? 100 : i === 18 ? 74 : i === 57 ? 90 : i === 60 ? 103 : i === 91 ? 94 : i === 115 ? 96 : v + (i%7===0 ? 7 : i%11===0 ? -6 : 0));
  const max = 220, min = 40;
  ctx.clearRect(0,0,w,h); ctx.font = "10px Segoe UI"; ctx.textAlign = "right"; ctx.textBaseline = "middle";
  for(let v=40; v<=200; v+=40) { const y = pad.t+(max-v)/(max-min)*(h-pad.t-pad.b); ctx.strokeStyle="#edf1f2"; ctx.beginPath(); ctx.moveTo(pad.l,y); ctx.lineTo(w-pad.r,y); ctx.stroke(); ctx.fillStyle="#9aa5af"; ctx.fillText(v,pad.l-8,y); }
  ctx.textAlign="center"; ctx.textBaseline="top";
  for(let i=0;i<actual.length;i+=24) { const x=pad.l+i/(actual.length-1)*(w-pad.l-pad.b); ctx.fillStyle="#9aa5af"; ctx.fillText(i===0?"25/01":i===48?"27/01":i===72?"29/01":i===96?"30/01":"31/01",x,h-pad.b+14); }
  function line(values,color,width,dash) {
    ctx.strokeStyle=color; ctx.lineWidth=width; ctx.setLineDash(dash||[]);
    ctx.beginPath(); values.forEach((v,i)=>{const x=pad.l+i/(values.length-1)*(w-pad.l-pad.r);const y=pad.t+(max-v)/(max-min)*(h-pad.t-pad.b);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();ctx.setLineDash([]);
  }
  line(actual,"#8fa2c1",2);
  line(predicted,"#ee9a74",2,[5,5]);
  ctx.setLineDash([]);
  predicted.forEach((v,i)=>{if(i%12===0){const x=pad.l+i/(predicted.length-1)*(w-pad.l-pad.r),y=pad.t+(max-v)/(max-min)*(h-pad.t-pad.b);ctx.fillStyle="#ee9a74";ctx.beginPath();ctx.arc(x,y,3,0,Math.PI*2);ctx.fill();}});
}

function renderScenario(index) {
  const s=scenarios[index];
  document.querySelectorAll(".scenario-tab").forEach((b,i)=>b.classList.toggle("active",i===index));
  document.getElementById("scenarioStatus").textContent=s.status;
  document.getElementById("scenarioStatus").style.color=s.status==="TOT"?"#087c78":"#a64d47";
  document.getElementById("scenarioTot").textContent=s.tot+"%";
  document.getElementById("scenarioBad").textContent=s.bad+"%";
  document.getElementById("scenarioValues").innerHTML=s.values.map(v=>`<div><small>${v[0]}</small><strong>${v[1]}</strong></div>`).join("");
}
document.querySelectorAll(".scenario-tab").forEach(b=>b.addEventListener("click",()=>renderScenario(Number(b.dataset.scenario))));

fetch("assets/test_results.json").then(r=>r.json()).then(rows=>{
  window.testRows=rows;
  renderWarnings(rows);
  renderHistory(rows);
}).catch(()=>{
  renderWarnings([]); renderHistory([]);
});

function renderWarnings(rows) {
  const errors=rows.filter(r=>r.Dung_Sai==="Sai").slice(0,3);
  const fallback=[
    {Thoi_diem:"2026-01-30 19:00",AQI_Thuc_Te:97,Loai_Loi:"Canh bao gia (FP)",Xac_Suat_Tot_Pct:0.7},
    {Thoi_diem:"2026-01-29 19:00",AQI_Thuc_Te:96,Loai_Loi:"Canh bao gia (FP)",Xac_Suat_Tot_Pct:2},
    {Thoi_diem:"2026-01-28 11:00",AQI_Thuc_Te:103,Loai_Loi:"Bo sot canh bao (FN)",Xac_Suat_Tot_Pct:96.7}
  ];
  const list=errors.length?errors:fallback;
  document.getElementById("warningList").innerHTML=list.map(r=>{
    const miss=r.Loai_Loi.includes("Bo sot");
    return `<div class="warning-item ${miss?"miss-item":"bad-item"}"><small>${String(r.Thoi_diem).replace("  "," ")}</small><strong>AQI ${r.AQI_Thuc_Te}</strong><span>${miss?"Bo sot canh bao":"Canh bao gia"} · ${r.Xac_Suat_Tot_Pct}%</span></div>`;
  }).join("");
}
function renderHistory(rows,filter="Tat ca") {
  const filtered=filter==="Tat ca"?rows:rows.filter(r=>r.Dung_Sai===filter);
  document.getElementById("historyBody").innerHTML=filtered.map(r=>{
    const actualClass=r.Thuc_Te==="Tot"?"tot":"xau";
    const predClass=r.Du_Bao==="Tot"?"tot":"xau";
    const ok=r.Dung_Sai==="Dung";
    return `<tr><td>${String(r.Thoi_diem).replace("T"," ")}</td><td><b>${r.AQI_Thuc_Te}</b></td><td><span class="tag ${actualClass}">${r.Thuc_Te}</span></td><td><span class="tag ${predClass}">${r.Du_Bao}</span></td><td><span class="tag ${ok?"ok":"err"}">${r.Dung_Sai}</span></td><td><b>${r.Do_Tu_Tin_Pct}%</b></td></tr>`;
  }).join("");
}
document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{document.querySelectorAll(".filter").forEach(b=>b.classList.remove("active"));btn.classList.add("active");renderHistory(window.testRows||[],btn.dataset.filter);}));

window.addEventListener("resize",()=>{if(document.getElementById("overview").classList.contains("active"))drawTrendChart();});
renderScenario(0);
requestAnimationFrame(drawTrendChart);

const uploadModal = document.getElementById("uploadModal");
const fileInput = document.getElementById("fileInput");
const dropzone = document.getElementById("dropzone");
const uploadProgress = document.getElementById("uploadProgress");
const uploadPreview = document.getElementById("uploadPreview");
const applyUpload = document.getElementById("applyUpload");
let uploadedRows = null;
let uploadedName = "";

function openUpload() {
  uploadModal.classList.add("open");
  uploadModal.setAttribute("aria-hidden", "false");
}
function closeUpload() {
  uploadModal.classList.remove("open");
  uploadModal.setAttribute("aria-hidden", "true");
}
document.getElementById("openUpload").addEventListener("click", openUpload);
document.querySelectorAll("[data-close-upload]").forEach(el => el.addEventListener("click", closeUpload));

["dragenter","dragover"].forEach(name => dropzone.addEventListener(name, e => {
  e.preventDefault();
  dropzone.classList.add("dragover");
}));
["dragleave","drop"].forEach(name => dropzone.addEventListener(name, e => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
}));
dropzone.addEventListener("drop", e => {
  if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", e => {
  if (e.target.files.length) handleFile(e.target.files[0]);
});

async function handleFile(file) {
  const ext = file.name.split(".").pop().toLowerCase();
  if (!["xlsx","xls","csv"].includes(ext)) {
    document.getElementById("dropTitle").textContent = "Dinh dang tep khong duoc ho tro";
    document.getElementById("dropHint").textContent = "Hay chon tep .xlsx, .xls hoac .csv";
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    document.getElementById("dropTitle").textContent = "Tep vuot qua 20 MB";
    return;
  }
  uploadedName = file.name;
  document.getElementById("fileName").textContent = file.name;
  document.getElementById("fileSize").textContent = file.size < 1024 * 1024 ? `${Math.ceil(file.size / 1024)} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`;
  uploadProgress.hidden = false;
  uploadPreview.hidden = true;
  applyUpload.disabled = true;
  document.getElementById("progressBar").style.width = "18%";

  try {
    let rows = [];
    if (ext === "csv") {
      const text = await file.text();
      rows = parseCSV(text);
    } else {
      if (typeof XLSX === "undefined") throw new Error("Thu vien Excel chua san sang.");
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type:"array" });
      const preferred = workbook.SheetNames.find(n => ["Chi_Tiet_Test","Du_Doan_Moi","Thong_Ke_EDA"].includes(n)) || workbook.SheetNames[0];
      rows = XLSX.utils.sheet_to_json(workbook.Sheets[preferred], { defval:"" });
      if (preferred === "Chi_Tiet_Test") rows = rows.filter(r => r.Thoi_diem);
    }
    document.getElementById("progressBar").style.width = "100%";
    uploadedRows = rows;
    renderUploadPreview(rows);
    applyUpload.disabled = rows.length === 0;
  } catch (error) {
    document.getElementById("dropTitle").textContent = "Khong the doc tep";
    document.getElementById("dropHint").textContent = error.message || "Hay thu tep khac.";
  }
}

function parseCSV(text) {
  const lines = text.split(/\r?\n/).filter(line => line.trim());
  if (!lines.length) return [];
  const delimiter = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(delimiter).map(h => h.trim().replace(/^"|"$/g,""));
  return lines.slice(1).map(line => {
    const values = line.split(delimiter).map(v => v.trim().replace(/^"|"$/g,""));
    return Object.fromEntries(headers.map((h,i) => [h, values[i] ?? ""]));
  });
}

function renderUploadPreview(rows) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]).filter(h => h && h !== "index").slice(0,7);
  document.getElementById("previewCount").textContent = `${rows.length} dong`;
  document.getElementById("previewHead").innerHTML = `<tr>${headers.map(h => `<th>${h}</th>`).join("")}</tr>`;
  document.getElementById("previewBody").innerHTML = rows.slice(0,8).map(row =>
    `<tr>${headers.map(h => `<td>${row[h] ?? ""}</td>`).join("")}</tr>`
  ).join("");
  uploadPreview.hidden = false;
}

applyUpload.addEventListener("click", () => {
  if (!uploadedRows) return;
  const hasTestShape = uploadedRows.some(r => r.Thoi_diem && r.Dung_Sai);
  if (hasTestShape) {
    window.testRows = uploadedRows;
    renderHistory(uploadedRows);
  } else {
    const tableRows = uploadedRows.slice(0,20).map(r => ({
      Thoi_diem:r.Thoi_diem || r.time || r["Thoi diem"] || "-",
      AQI_Thuc_Te:r.AQI_Thuc_Te || r.computed_us_aqi || r.AQI || "-",
      Thuc_Te:r.Thuc_Te || "-",
      Du_Bao:r.Du_Bao || "-",
      Dung_Sai:r.Dung_Sai || "-",
      Do_Tu_Tin_Pct:r.Do_Tu_Tin_Pct || "-"
    }));
    window.testRows = tableRows;
    renderHistory(tableRows);
  }
  setView("history");
  closeUpload();
});
