const express = require('express');
const client = require('prom-client');

const app = express();
app.use(express.json());
app.use(express.static('public')); // отдаём твой HTML/CSS/JS

// Метрики
const register = new client.Registry();
client.collectDefaultMetrics({ register });
const httpLatency = new client.Histogram({
  name: 'http_server_request_duration_seconds',
  help: 'HTTP latency',
  labelNames: ['route','method','code'],
  buckets: [0.005,0.01,0.025,0.05,0.1,0.25,0.5,1,2,5]
});
register.registerMetric(httpLatency);
const todosCreated = new client.Counter({ name: 'todos_created_total', help: 'Todos created' });
register.registerMetric(todosCreated);

// Внутрипроцессная «БД»
let todos = [{ id:1, text:'learn prom', done:true }];

const timed = (route, h) => async (req,res,next)=>{
  const end = httpLatency.startTimer({ route, method:req.method });
  res.on('finish', ()=> end({ code: res.statusCode }));
  try { await h(req,res,next) } catch(e){ next(e) }
};

app.get('/api/health', timed('/api/health', (req,res)=> {
  res.json({ ok:true, ts: Date.now() });
}));

app.get('/api/todos', timed('/api/todos', (req,res)=> {
  res.json(todos);
}));

app.post('/api/todos', timed('/api/todos', (req,res)=> {
  const id = (todos.at(-1)?.id || 0) + 1;
  const text = (req.body && req.body.text) ? String(req.body.text) : 'item';
  const item = { id, text, done:false };
  todos.push(item);
  todosCreated.inc();
  res.status(201).json(item);
}));

app.get('/api/error', timed('/api/error', (_req,res)=>{
  res.status(500).json({ error:'demo' });
}));

app.get('/metrics', async (_req,res)=>{
  res.set('Content-Type', register.contentType);
  res.end(await register.metrics());
});

const port = process.env.PORT || 3000;
app.listen(port, ()=> console.log('API on', port));
