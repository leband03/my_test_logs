// Быстрый помощник
const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise(r=>setTimeout(r,ms));

const healthBox = $("healthBox");
const latencyBox = $("latencyBox");
const todosBox = $("todosBox");
const loadBox = $("loadBox");
const errorBox = $("errorBox");

$("btnHealth").onclick = async () => {
  try{
    const r = await fetch("/api/health");
    const j = await r.json();
    healthBox.textContent = JSON.stringify(j, null, 2);
    flash(healthBox, "good");
  } catch(e){
    healthBox.textContent = "Ошибка запроса /api/health: " + e.message;
    flash(healthBox, "bad");
  }
};

$("btnMetrics").onclick = () => {
  // Просто открываем метрики — браузер покажет текст
  window.location.href = "/metrics";
};

$("btnLatency").onclick = async () => {
  const N = 20;
  const times = [];
  for(let i=0;i<N;i++){
    const t0 = performance.now();
    await fetch("/api/health").then(res => res.json()).catch(()=>{});
    const t1 = performance.now();
    times.push(t1 - t0);
    await sleep(100);
  }
  const avg = (times.reduce((a,b)=>a+b,0)/times.length).toFixed(1);
  const p95 = percentile(times, 95).toFixed(1);
  latencyBox.textContent = `Клиентская латентность (ms): avg=${avg}, p95=${p95}\n` +
    `Сэмплы: [${times.map(x=>x.toFixed(0)).join(", ")}]`;
  flash(latencyBox, "note");
};

$("btnAdd").onclick = async () => {
  const text = $("todoText").value.trim() || "item";
  try{
    await fetch("/api/todos", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({ text })
    });
    $("todoText").value = "";
    $("btnList").click();
  }catch(e){
    todosBox.textContent = "Ошибка POST /api/todos: " + e.message;
    flash(todosBox, "bad");
  }
};

$("btnList").onclick = async () => {
  try{
    const r = await fetch("/api/todos");
    const j = await r.json();
    todosBox.textContent = JSON.stringify(j, null, 2);
    flash(todosBox, "good");
  }catch(e){
    todosBox.textContent = "Ошибка GET /api/todos: " + e.message;
    flash(todosBox, "bad");
  }
};

$("btnError").onclick = async () => {
  try{
    const r = await fetch("/api/error");
    const txt = await r.text();
    errorBox.textContent = `Статус: ${r.status}\nОтвет:\n${txt}`;
    flash(errorBox, r.ok ? "note" : "bad");
  }catch(e){
    errorBox.textContent = "Ошибка запроса /api/error: " + e.message;
    flash(errorBox, "bad");
  }
};

// Генератор нагрузки
let loadTimer = null, loadTimerPost = null, loadCount = 0, postCount = 0;

$("btnLoadStart").onclick = () => {
  if (loadTimer) return;
  loadCount = 0; postCount = 0;
  loadTimer = setInterval(async () => {
    try { await fetch("/api/todos"); loadCount++; } catch (_){}
    updateLoadBox();
  }, 200);

  loadTimerPost = setInterval(async () => {
    try {
      await fetch("/api/todos", { method:"POST", headers:{ "Content-Type":"application/json" }, body: JSON.stringify({ text:"auto" }) });
      postCount++;
      updateLoadBox();
    } catch (_){}
  }, 5000);

  $("btnLoadStart").disabled = true;
  $("btnLoadStop").disabled = false;
  updateLoadBox();
};

$("btnLoadStop").onclick = () => {
  clearInterval(loadTimer); clearInterval(loadTimerPost);
  loadTimer = null; loadTimerPost = null;
  $("btnLoadStart").disabled = false;
  $("btnLoadStop").disabled = true;
  updateLoadBox();
};

function updateLoadBox(){
  loadBox.textContent = `GET /api/todos: ${loadCount} reqs\nPOST /api/todos: ${postCount} reqs\n` +
    `Совет: открой Grafana → смотри RPS, latency, error rate.`;
}

function percentile(arr, p){
  if(arr.length===0) return 0;
  const s = [...arr].sort((a,b)=>a-b);
  const idx = Math.ceil((p/100)*s.length)-1;
  return s[Math.max(0, Math.min(idx, s.length-1))];
}

function flash(el, cls){
  el.classList.remove("good","bad","note");
  void el.offsetWidth; // reflow
  el.classList.add(cls);
}
