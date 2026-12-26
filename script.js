const AQI_THRESHOLD = 100;
const PROB_THRESHOLD = 0.5;
const AQI_CATEGORY_THRESHOLDS = [50,100,150,200,300];
const scenarios = [
  { tot:100,bad:0,values:[["PM10","21.6 µg/m³"],["PM2.5","21.5 µg/m³"],["CO","835 µg/m³"],["NO₂","15.4 µg/m³"],["SO₂","23.1 µg/m³"],["O₃","36 µg/m³"],["AQI đầu vào","74"],["Giờ trong ngày","8h"],["Thứ trong tuần (0–6)","4"],["AQI trễ 1 giờ","75"],["AQI trễ 3 giờ","69"],["AQI trễ 24 giờ","107"]] },
  { tot:91.3,bad:8.7,values:[["PM10","37.1 µg/m³"],["PM2.5","36.1 µg/m³"],["CO","964 µg/m³"],["NO₂","19.6 µg/m³"],["SO₂","22.4 µg/m³"],["O₃","84 µg/m³"],["AQI đầu vào","102"],["Giờ trong ngày","13h"],["Thứ trong tuần (0–6)","6"],["AQI trễ 1 giờ","108"],["AQI trễ 3 giờ","115"],["AQI trễ 24 giờ","109"]] },
  { tot:0,bad:100,values:[["PM10","128.1 µg/m³"],["PM2.5","128.1 µg/m³"],["CO","1259 µg/m³"],["NO₂","86.8 µg/m³"],["SO₂","53.2 µg/m³"],["O₃","30 µg/m³"],["AQI đầu vào","204"],["Giờ trong ngày","21h"],["Thứ trong tuần (0–6)","6"],["AQI trễ 1 giờ","210"],["AQI trễ 3 giờ","182"],["AQI trễ 24 giờ","227"]] }
];

const toTimestamp = time => new Date(String(time).replace(" ","T")).getTime();
const getTimeValue = row => row.Thoi_diem || row.time || row["Thoi diem"] || "";
const toFiniteNumber = value => value === null || value === undefined || String(value).trim()==="" ? NaN : Number(value);
const getAqiValue = row => toFiniteNumber(row.AQI_Thuc_Te ?? row.computed_us_aqi ?? row.AQI);
const chartDataFromRows = rows => [...rows]
  .filter(row => Number.isFinite(toTimestamp(getTimeValue(row))) && Number.isFinite(getAqiValue(row)))
  .sort((a,b) => toTimestamp(getTimeValue(a))-toTimestamp(getTimeValue(b)))
  .map(item => {
    const date=new Date(toTimestamp(getTimeValue(item))),dd=String(date.getDate()).padStart(2,"0"),mm=String(date.getMonth()+1).padStart(2,"0"),hh=String(date.getHours()).padStart(2,"0");
    const targetDate=new Date(date.getTime()+60*60*1000),targetDd=String(targetDate.getDate()).padStart(2,"0"),targetMm=String(targetDate.getMonth()+1).padStart(2,"0"),targetHh=String(targetDate.getHours()).padStart(2,"0"),targetYear=targetDate.getFullYear();
    return {...item,timestamp:date.getTime(),aqi:getAqiValue(item),labelDate:`${dd}/${mm}`,labelHour:`${hh}h`,labelFull:`${dd}/${mm}/${date.getFullYear()} ${hh}:00`,forecastFull:`${dd}/${mm}/${date.getFullYear()} ${hh}:00`,targetFull:`${targetDd}/${targetMm}/${targetYear} ${targetHh}:00`};
  });
function getAqiCategory(aqi){
  const value=Math.round(Number(aqi));
  if(!Number.isFinite(value)||value<0)return {label:"Không xác định",className:"unknown"};
  if(value<=50)return {label:"Tốt",className:"good"};
  if(value<=100)return {label:"Trung bình",className:"moderate"};
  if(value<=150)return {label:"Kém",className:"poor"};
  if(value<=200)return {label:"Xấu",className:"unhealthy"};
  if(value<=300)return {label:"Rất xấu",className:"very-unhealthy"};
  if(value<=500)return {label:"Nguy hại",className:"hazardous"};
  return {label:"Vượt thang AQI",className:"unknown"};
}
function getModelClassFromAQI(aqi){return Number(aqi)>AQI_THRESHOLD?1:0;}
function getModelClassText(label){return label===1?"Vượt ngưỡng (>100)":"Trong ngưỡng (≤100)";}
function parseModelClass(value){
  if(value===0||value===1)return value;
  const normalized=String(value??"").trim().toLowerCase();
  if(["xau","xấu","bad","vượt ngưỡng (>100)","1","true"].includes(normalized))return 1;
  if(["tot","tốt","good","trong ngưỡng (≤100)","0","false"].includes(normalized))return 0;
  return NaN;
}
function getPredictedLabel(probBad){return Number(probBad)>=PROB_THRESHOLD?1:0;}
function formatPredictionInfo(actualLabel,predLabel,probBad){
  const boundedProbBad=Math.min(1,Math.max(0,Number(probBad))),probGood=1-boundedProbBad,confidence=predLabel===1?boundedProbBad:probGood;
  let errorType="Dự đoán đúng";
  if(actualLabel===0&&predLabel===1)errorType="Cảnh báo giả";
  if(actualLabel===1&&predLabel===0)errorType="Bỏ sót cảnh báo";
  return {actualText:getModelClassText(actualLabel),predText:getModelClassText(predLabel),predLabel,actualClass:actualLabel===1?"above":"within",predClass:predLabel===1?"above":"within",errorType,confidenceText:`${(confidence*100).toFixed(1)}%`,probBadText:`${(boundedProbBad*100).toFixed(1)}%`,probGoodText:`${(probGood*100).toFixed(1)}%`};
}
function getPredictionInfo(row){
  const aqi=getAqiValue(row),recordedActual=parseModelClass(row.Thuc_Te),actual=Number.isFinite(recordedActual)?recordedActual:(Number.isFinite(aqi)?getModelClassFromAQI(aqi):0);
  const probabilityPct=toFiniteNumber(row.Xac_Suat_Xau_Pct),recordedPrediction=parseModelClass(row.Du_Bao);
  const probBad=Number.isFinite(probabilityPct)?probabilityPct/100:(recordedPrediction===1?1:0);
  const pred=Number.isFinite(probabilityPct)?getPredictedLabel(probBad):(Number.isFinite(recordedPrediction)?recordedPrediction:0);
  return formatPredictionInfo(actual,pred,probBad);
}

function setView(view){
  document.querySelectorAll(".view").forEach(el=>el.classList.toggle("active",el.id===view));
  document.querySelectorAll(".nav-item").forEach(el=>el.classList.toggle("active",el.dataset.view===view));
  document.getElementById("pageTitle").textContent={overview:"Tổng quan AQI",forecast:"Dự báo AQI",analysis:"Phân tích mô hình",history:"Lịch sử dữ liệu"}[view];
  if(view==="overview")requestAnimationFrame(drawTrendChart);
  if(view==="history"&&window.testRows)renderHistory(window.testRows);
}
document.querySelectorAll(".nav-item").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.view)));
document.querySelectorAll("[data-view-target]").forEach(b=>b.addEventListener("click",()=>setView(b.dataset.viewTarget)));

function drawTrendChart(){
  const canvas=document.getElementById("trendChart");if(!canvas||!canvas.offsetWidth)return;
  const data=chartDataFromRows(window.testRows||[]);if(!data.length)return;
  document.getElementById("chartDateRange").textContent=`${data[0].labelDate} - ${data[data.length-1].labelDate}`;
  const dpr=window.devicePixelRatio||1,rect=canvas.getBoundingClientRect();
  canvas.width=Math.round(rect.width*dpr);canvas.height=Math.round(rect.height*dpr);
  const ctx=canvas.getContext("2d");ctx.scale(dpr,dpr);
  const w=rect.width,h=rect.height,pad={l:42,r:46,t:18,b:38},values=data.map(p=>p.aqi),probabilities=data.map(p=>toFiniteNumber(p.Xac_Suat_Xau_Pct)),hasProbabilities=probabilities.some(Number.isFinite),max=500,min=0;
  ctx.clearRect(0,0,w,h);ctx.font="10px Segoe UI";ctx.textAlign="right";ctx.textBaseline="middle";
  ctx.save();
  ctx.fillStyle="#667885";
  ctx.font="800 9px Segoe UI";
  ctx.translate(11,(pad.t+h-pad.b)/2);
  ctx.rotate(-Math.PI/2);
  ctx.textAlign="center";
  ctx.fillText("AQI thực tế",0,0);
  ctx.restore();
  ctx.save();
  ctx.fillStyle="#667885";
  ctx.font="800 9px Segoe UI";
  ctx.translate(w-8,(pad.t+h-pad.b)/2);
  ctx.rotate(Math.PI/2);
  ctx.textAlign="center";
  ctx.fillText("Xác suất (%)",0,0);
  ctx.restore();
  for(let v=0;v<=500;v+=50){const y=pad.t+(max-v)/(max-min)*(h-pad.t-pad.b);ctx.strokeStyle="#edf1f2";ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();ctx.fillStyle="#9aa5af";ctx.fillText(v,pad.l-8,y);}
  for(const threshold of AQI_CATEGORY_THRESHOLDS){const y=pad.t+(max-threshold)/(max-min)*(h-pad.t-pad.b);ctx.strokeStyle=threshold===AQI_THRESHOLD?"#d57853":"#b8a29a";ctx.lineWidth=threshold===AQI_THRESHOLD?1.7:1.1;ctx.setLineDash([4,4]);ctx.beginPath();ctx.moveTo(pad.l,y);ctx.lineTo(w-pad.r,y);ctx.stroke();}ctx.setLineDash([]);
  if(hasProbabilities){ctx.textAlign="left";for(let v=0;v<=100;v+=20){const y=pad.t+(100-v)/100*(h-pad.t-pad.b);ctx.fillStyle="#9aa5af";ctx.fillText(`${v}%`, w-pad.r+7,y);}}
  ctx.textAlign="center";ctx.textBaseline="top";
  const labelIndexes=data.map((row,i)=>({row,i}))
    .filter(({row})=>row.timestamp&&new Date(row.timestamp).getHours()%6===0)
    .map(({i})=>i);
  if(!labelIndexes.includes(0))labelIndexes.unshift(0);
  if(!labelIndexes.includes(data.length-1))labelIndexes.push(data.length-1);
  labelIndexes.forEach(i=>{
    const x=pad.l+i/(data.length-1||1)*(w-pad.l-pad.r);
    ctx.fillStyle="#9aa5af";
    ctx.font="8.5px Segoe UI";
    ctx.fillText(data[i].labelDate,x,h-pad.b+10);
    ctx.fillText(`${data[i].labelHour}`,x,h-pad.b+21);
  });
  ctx.strokeStyle="#8fa2c1";ctx.lineWidth=2;ctx.beginPath();
  values.forEach((v,i)=>{const x=pad.l+i/(values.length-1||1)*(w-pad.l-pad.r),y=pad.t+(max-v)/(max-min)*(h-pad.t-pad.b);i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();
  if(hasProbabilities){
    ctx.strokeStyle="#ee9a74";ctx.lineWidth=2;ctx.setLineDash([6,4]);ctx.beginPath();let drawing=false;
    probabilities.forEach((v,i)=>{
      if(!Number.isFinite(v)){drawing=false;return;}
      const x=pad.l+i/(probabilities.length-1||1)*(w-pad.l-pad.r),y=pad.t+(100-v)/100*(h-pad.t-pad.b);
      if(drawing)ctx.lineTo(x,y);else{ctx.moveTo(x,y);drawing=true;}
    });ctx.stroke();ctx.setLineDash([]);
    const probabilityThresholdY=pad.t+(1-PROB_THRESHOLD)*(h-pad.t-pad.b);
    ctx.strokeStyle="#9b8db7";ctx.lineWidth=1.25;ctx.setLineDash([3,4]);ctx.beginPath();ctx.moveTo(pad.l,probabilityThresholdY);ctx.lineTo(w-pad.r,probabilityThresholdY);ctx.stroke();ctx.setLineDash([]);
  }
}

function setupChartTooltip(){
  const canvas=document.getElementById("trendChart"),tooltip=document.getElementById("chartTooltip"),hoverLine=document.getElementById("chartHoverLine");
  if(!canvas||!tooltip||!hoverLine||canvas.dataset.tooltipReady==="true")return;
  canvas.dataset.tooltipReady="true";
  canvas.addEventListener("mousemove",event=>{
    const data=chartDataFromRows(window.testRows||[]);
    if(!data.length)return;
    const rect=canvas.getBoundingClientRect(),mouseX=event.clientX-rect.left;
    const pad={l:42,r:46,t:18,b:38};
    if(mouseX<pad.l||mouseX>rect.width-pad.r){
      tooltip.hidden=true;
      hoverLine.hidden=true;
      return;
    }
    const ratio=(mouseX-pad.l)/(rect.width-pad.l-pad.r);
    const index=Math.round(Math.max(0,Math.min(1,ratio))*(data.length-1));
    const row=data[index];
    const probability=toFiniteNumber(row.Xac_Suat_Xau_Pct);
    const probabilityText=Number.isFinite(probability)?`${probability.toFixed(1)}%`:"Không có";
    const pointX=pad.l+index/(data.length-1||1)*(rect.width-pad.l-pad.r);
    hoverLine.hidden=false;
    hoverLine.style.left=`${pointX}px`;
    tooltip.innerHTML=`<strong>Thời điểm dự báo: ${row.forecastFull}</strong><span><i>Mốc mục tiêu (+1h)</i><b>${row.targetFull}</b></span><span><i>AQI thực tế</i><b>${row.aqi}</b></span><span><i>Xác suất mô hình P(AQI &gt; 100)</i><b>${probabilityText}</b></span>`;
    tooltip.hidden=false;
    const tooltipWidth=tooltip.offsetWidth,tooltipHeight=tooltip.offsetHeight;
    const mouseY=event.clientY-rect.top;
    let left=mouseX+12;
    if(left+tooltipWidth>rect.width)left=mouseX-tooltipWidth-12;
    let top=mouseY-tooltipHeight-12;
    if(top<0)top=mouseY+12;
    tooltip.style.left=`${Math.max(6,Math.min(left,rect.width-tooltipWidth-6))}px`;
    tooltip.style.top=`${Math.max(6,Math.min(top,rect.height-tooltipHeight-6))}px`;
  });
  canvas.addEventListener("mouseleave",()=>{tooltip.hidden=true;hoverLine.hidden=true;});
}

function renderScenario(index){
  const s=scenarios[index],above=Number(s.bad)/100>=PROB_THRESHOLD;
  document.querySelectorAll(".scenario-tab").forEach((b,i)=>b.classList.toggle("active",i===index));
  const el=document.getElementById("scenarioStatus");el.textContent=above?"Vượt ngưỡng (>100)":"Trong ngưỡng (≤100)";el.classList.toggle("exceed",above);el.classList.toggle("within",!above);
  document.getElementById("scenarioTot").textContent=`${s.tot}%`;document.getElementById("scenarioBad").textContent=`${s.bad}%`;
  document.getElementById("scenarioValues").innerHTML=s.values.map(v=>`<div><small>${v[0]}</small><strong>${v[1]}</strong></div>`).join("");
}
document.querySelectorAll(".scenario-tab").forEach(b=>b.addEventListener("click",()=>renderScenario(Number(b.dataset.scenario))));

function renderWarnings(rows){
  let errors=[...rows].filter(r=>{const info=getPredictionInfo(r);return info.actualText!==info.predText;}).sort((a,b)=>toTimestamp(getTimeValue(b))-toTimestamp(getTimeValue(a))).slice(0,3);
  if(!errors.length)errors=[
    {Thoi_diem:"2026-01-30 19:00",AQI_Thuc_Te:97,Du_Bao:"Xau",Xac_Suat_Xau_Pct:99.3},
    {Thoi_diem:"2026-01-29 19:00",AQI_Thuc_Te:96,Du_Bao:"Xau",Xac_Suat_Xau_Pct:98},
    {Thoi_diem:"2026-01-28 11:00",AQI_Thuc_Te:103,Du_Bao:"Tot",Xac_Suat_Xau_Pct:3.3}
  ];
  document.getElementById("warningList").innerHTML=errors.map(r=>{
    const info=getPredictionInfo(r),miss=info.errorType==="Bỏ sót cảnh báo";
    const actual=getAqiValue(r),predictedText=info.predLabel===1?">100":"≤100";
    return `<div class="warning-item ${miss?"miss-item":"bad-item"}">
      <small>Thời điểm dự báo: ${String(getTimeValue(r)).replace("T"," ").replace(/:\d{2}:?\d{0,2}$/,"")}</small>
      <div class="warning-values">
        <div><span>AQI thực tế</span><strong>${Number.isFinite(actual)?actual:"-"}</strong></div>
        <div><span>AQI dự báo</span><strong>${predictedText}</strong></div>
        <div><span>Sai lệch AQI</span><strong>Không khả dụng</strong></div>
      </div>
      <span>${info.errorType} · ${info.confidenceText}</span>
    </div>`;
  }).join("");
}
function renderHistory(rows,filter="Tat ca"){
  const enriched=[...rows].sort((a,b)=>toTimestamp(getTimeValue(a))-toTimestamp(getTimeValue(b))).map(r=>{
    const info=getPredictionInfo(r),aqi=getAqiValue(r),category=getAqiCategory(aqi);
    return {...r,aqiCategory:category,actualModelText:info.actualText,predictedModelText:info.predText,actualModelClass:info.actualClass,predictedModelClass:info.predClass,Dung_Sai:info.actualText===info.predText?"Dung":"Sai",Do_Tu_Tin_Pct:info.confidenceText};
  });
  const shown=filter==="Tat ca"?enriched:enriched.filter(r=>r.Dung_Sai===filter);
  document.getElementById("historyBody").innerHTML=shown.map(r=>`<tr><td>${String(getTimeValue(r)).replace("T"," ")}</td><td><b>${r.AQI_Thuc_Te??r.computed_us_aqi??"-"}</b></td><td><span class="tag category-tag aqi-category ${r.aqiCategory.className}">${r.aqiCategory.label}</span></td><td><span class="tag ${r.actualModelClass}">${r.actualModelText}</span></td><td><span class="tag ${r.predictedModelClass}">${r.predictedModelText}</span></td><td><span class="tag ${r.Dung_Sai==="Dung"?"ok":"err"}">${r.Dung_Sai==="Dung"?"Đúng":"Sai"}</span></td><td><b>${r.Do_Tu_Tin_Pct}</b></td></tr>`).join("");
}
document.querySelectorAll(".filter").forEach(b=>b.addEventListener("click",()=>{document.querySelectorAll(".filter").forEach(x=>x.classList.toggle("active",x===b));renderHistory(window.testRows||[],b.dataset.filter);}));

function validateHourlyForecastAlignment(rows){
  const chartRows=chartDataFromRows(rows);
  const irregular=chartRows.filter((row,i)=>i>0&&row.timestamp-chartRows[i-1].timestamp!==60*60*1000);
  const missingProbability=chartRows.filter(row=>!Number.isFinite(toFiniteNumber(row.Xac_Suat_Xau_Pct)));
  if(irregular.length)console.warn("Biểu đồ có khoảng cách không bằng 1 giờ:",irregular.map(row=>row.labelFull));
  if(missingProbability.length)console.warn("Thiếu xác suất dự báo tại các mốc:",missingProbability.map(row=>row.labelFull));
  return {hourly:irregular.length===0,probabilityMapped:missingProbability.length===0};
}

function renderOverviewForecast(rows){
  const chartRows=chartDataFromRows(rows);
  if(!chartRows.length)return;
  const row=chartRows[chartRows.length-1];
  const bad=toFiniteNumber(row.Xac_Suat_Xau_Pct);
  if(!Number.isFinite(bad))return;
  const good=100-bad;
  const above=bad>=PROB_THRESHOLD*100;
  document.getElementById("overviewForecastTime").textContent=`Dự báo cho ${row.targetFull}`;
  document.getElementById("overviewForecastPercent").textContent=`${(above?bad:good).toFixed(1)}%`;
  document.getElementById("overviewForecastClass").textContent=above?"Vượt ngưỡng (>100)":"Trong ngưỡng (≤100)";
  document.getElementById("overviewProbabilityBar").style.width=`${good}%`;
  document.getElementById("overviewProbabilityBar").parentElement.querySelector("i").style.left=`${good}%`;
  document.getElementById("overviewWithinProbability").textContent=`Trong ngưỡng: ${good.toFixed(1)}%`;
  document.getElementById("overviewAboveProbability").textContent=`Vượt ngưỡng: ${bad.toFixed(1)}%`;
}

fetch("assets/test_results.json").then(r=>{if(!r.ok)throw new Error(`HTTP ${r.status}`);return r.json();}).then(rows=>{
  window.testRows=chartDataFromRows(rows);validateHourlyForecastAlignment(rows);renderOverviewForecast(rows);renderWarnings(rows);renderHistory(window.testRows);requestAnimationFrame(drawTrendChart);
}).catch(error=>{console.error("Khong tai duoc du lieu ket qua AQI:",error);renderWarnings([]);});

const latestAqi=Number(document.querySelector(".gauge-value strong").textContent),badge=document.getElementById("currentAqiBadge"),latestCategory=getAqiCategory(latestAqi);
badge.textContent=latestCategory.label;badge.classList.remove("good","moderate","poor","unhealthy","very-unhealthy","hazardous","unknown");badge.classList.add(latestCategory.className);
window.addEventListener("resize",()=>{if(document.getElementById("overview").classList.contains("active"))drawTrendChart();});
renderScenario(0);requestAnimationFrame(drawTrendChart);
setupChartTooltip();

const uploadModal=document.getElementById("uploadModal"),fileInput=document.getElementById("fileInput"),dropzone=document.getElementById("dropzone"),applyUpload=document.getElementById("applyUpload");
let uploadedRows=null;
function closeUpload(){uploadModal.classList.remove("open");uploadModal.setAttribute("aria-hidden","true");}
document.getElementById("openUpload").addEventListener("click",()=>{uploadModal.classList.add("open");uploadModal.setAttribute("aria-hidden","false");});
document.querySelectorAll("[data-close-upload]").forEach(b=>b.addEventListener("click",closeUpload));
["dragenter","dragover"].forEach(name=>dropzone.addEventListener(name,e=>{e.preventDefault();dropzone.classList.add("dragover");}));
["dragleave","drop"].forEach(name=>dropzone.addEventListener(name,e=>{e.preventDefault();dropzone.classList.remove("dragover");}));
dropzone.addEventListener("drop",e=>{if(e.dataTransfer.files.length)handleFile(e.dataTransfer.files[0]);});
fileInput.addEventListener("change",e=>{if(e.target.files.length)handleFile(e.target.files[0]);});
async function handleFile(file){
  const ext=file.name.split(".").pop().toLowerCase();
  if(!["xlsx","xls","csv"].includes(ext)||file.size>20*1024*1024){document.getElementById("dropTitle").textContent=file.size>20*1024*1024?"Tệp vượt quá 20 MB":"Định dạng tệp không được hỗ trợ";return;}
  document.getElementById("fileName").textContent=file.name;document.getElementById("fileSize").textContent=`${Math.ceil(file.size/1024)} KB`;
  document.getElementById("uploadProgress").hidden=false;document.getElementById("uploadPreview").hidden=true;document.getElementById("progressBar").style.width="25%";applyUpload.disabled=true;
  try{
    let rows;
    if(ext==="csv")rows=parseCSV(await file.text());
    else{if(typeof XLSX==="undefined")throw new Error("Thư viện Excel chưa sẵn sàng.");const wb=XLSX.read(await file.arrayBuffer(),{type:"array"}),sheet=["Chi_Tiet_Test","Mau_Du_Bao_Sai","Du_Doan_Moi"].find(n=>wb.SheetNames.includes(n))||wb.SheetNames[0];rows=XLSX.utils.sheet_to_json(wb.Sheets[sheet],{defval:""});}
    uploadedRows=rows.filter(r=>getTimeValue(r));document.getElementById("progressBar").style.width="100%";renderUploadPreview(uploadedRows);applyUpload.disabled=!uploadedRows.length;
  }catch(error){console.error("Không đọc được tệp AQI:",error);document.getElementById("dropTitle").textContent="Không thể đọc tệp";document.getElementById("dropHint").textContent=error.message;}
}
function parseCSV(text){
  const lines=text.split(/\r?\n/).filter(x=>x.trim());if(!lines.length)return[];
  const sep=lines[0].includes(";")?";":",",headers=lines[0].split(sep).map(x=>x.trim().replace(/^"|"$/g,""));
  return lines.slice(1).map(line=>{const values=line.split(sep).map(x=>x.trim().replace(/^"|"$/g,""));return Object.fromEntries(headers.map((h,i)=>[h,values[i]??""]));});
}
function renderUploadPreview(rows){
  if(!rows.length)return;const headers=Object.keys(rows[0]).filter(h=>h&&h!=="index").slice(0,7);
  const localizedHeaders={Thoi_diem:"Thời điểm",AQI_Thuc_Te:"AQI thực tế",Thuc_Te:"Nhãn thực tế",Du_Bao:"Nhãn dự báo",Dung_Sai:"Kết quả",Xac_Suat_Tot_Pct:"Xác suất Tốt (%)",Xac_Suat_Xau_Pct:"Xác suất Xấu (%)",Do_Tu_Tin_Pct:"Độ tin cậy (%)"};
  const localizedValue=(key,value)=>{
    if((key==="Thuc_Te"||key==="Du_Bao"||key==="Du_bao_Nhan")&&value==="Tot")return "Tốt";
    if((key==="Thuc_Te"||key==="Du_Bao"||key==="Du_bao_Nhan")&&value==="Xau")return "Xấu";
    if(key==="Dung_Sai"&&value==="Dung")return "Đúng";
    return value;
  };
  document.getElementById("previewCount").textContent=`${rows.length} dòng`;
  document.getElementById("previewHead").innerHTML=`<tr>${headers.map(h=>`<th>${localizedHeaders[h]||h}</th>`).join("")}</tr>`;
  document.getElementById("previewBody").innerHTML=rows.slice(0,8).map(r=>`<tr>${headers.map(h=>`<td>${localizedValue(h,r[h]??"")}</td>`).join("")}</tr>`).join("");
  document.getElementById("uploadPreview").hidden=false;
}
applyUpload.addEventListener("click",()=>{
  if(!uploadedRows)return;validateHourlyForecastAlignment(uploadedRows);window.testRows=chartDataFromRows(uploadedRows);renderOverviewForecast(uploadedRows);renderHistory(window.testRows);renderWarnings(uploadedRows);setView("history");closeUpload();
});
