const express = require('express');
const { Pool } = require('pg');
const { createClient } = require('redis');

const app = express();
app.use(express.json());

// Conexión limpia a Postgres
const pool = new Pool({
  host: 'db',
  port: 5432,
  user: 'usuario_prueba',
  password: 'password_prueba',
  database: 'base_prueba',
});

// Conexión limpia a Redis
const cache = createClient({
  socket: { host: 'cache', port: 6379 }
});
cache.on('error', (err) => console.error('Redis Error', err));
cache.connect().then(() => console.log('Conectado a Redis con éxito'));

const CACHE_KEY = 'tasks';

// 1. Healthcheck
app.get('/health', (req, res) => {
  return res.json({ status: 'ok' });
});

// 2. GET /tasks - Listar todas (con caché)
app.get('/tasks', async (req, res) => {
  try {
    const cachedTasks = await cache.get(CACHE_KEY);
    if (cachedTasks) {
      return res.json({ source: 'cache', data: JSON.parse(cachedTasks) });
    }

    const result = await pool.query('SELECT * FROM tasks ORDER BY id ASC');
    await cache.setEx(CACHE_KEY, 30, JSON.stringify(result.rows));
    return res.json({ source: 'database', data: result.rows });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// 3. GET /tasks/:id - Obtener una sola tarea
app.get('/tasks/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// 4. POST /tasks - Crear tarea (Invalida caché)
app.post('/tasks', async (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });
  try {
    const result = await pool.query(
      'INSERT INTO tasks (title, description) VALUES ($1, $2) RETURNING *',
      [title, description || '']
    );
    await cache.del(CACHE_KEY); // Invalida la caché obligatoriamente
    return res.status(201).json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// 5. PATCH /tasks/:id - Cambiar estado (Invalida caché)
app.patch('/tasks/:id', async (req, res) => {
  const { status } = req.body;
  const validStatuses = ['pending', 'in-progress', 'done'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${validStatuses.join(', ')}` });
  }
  try {
    const result = await pool.query(
      'UPDATE tasks SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    await cache.del(CACHE_KEY); // Invalida la caché obligatoriamente
    return res.json(result.rows[0]);
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// 6. DELETE /tasks/:id - Borrar tarea (Invalida caché)
app.delete('/tasks/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING *', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    await cache.del(CACHE_KEY); // Invalida la caché obligatoriamente
    return res.json({ message: 'Task deleted', task: result.rows[0] });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

app.listen(3000, () => console.log('API corriendo en el puerto 3000'));
