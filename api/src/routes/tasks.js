const express = require('express');
const router = express.Router();
const pool = require('../db');
const cache = require('../cache');

const CACHE_KEY = 'all_tasks';
const CACHE_TTL = 30;

// GET /tasks — Listar todas las tareas (Con caché de Redis)
router.get('/', async (req, res) => {
  try {
    const cached = await cache.get(CACHE_KEY);
    if (cached) {
      return res.json({ source: 'cache', data: JSON.parse(cached) });
    }
    const result = await pool.query('SELECT * FROM tasks ORDER BY created_at DESC');
    await cache.setEx(CACHE_KEY, CACHE_TTL, JSON.stringify(result.rows));
    res.json({ source: 'database', data: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /tasks/:id — Obtener una sola tarea
router.get('/:id', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM tasks WHERE id = $1', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /tasks — Crear una nueva tarea (Borra la caché para actualizar la lista)
router.post('/', async (req, res) => {
  const { title, description } = req.body;
  if (!title) return res.status(400).json({ error: 'Title is required' });
  try {
    const result = await pool.query(
      'INSERT INTO tasks (title, description) VALUES ($1, $2) RETURNING *',
      [title, description || '']
    );
    await cache.del(CACHE_KEY); // Invalida la caché vieja
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /tasks/:id — Actualizar el estado de una tarea
router.patch('/:id', async (req, res) => {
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
    await cache.del(CACHE_KEY); // Invalida la caché vieja
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /tasks/:id — Eliminar una tarea
router.delete('/:id', async (req, res) => {
  try {
    const result = await pool.query('DELETE FROM tasks WHERE id = $1 RETURNING *', [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Task not found' });
    await cache.del(CACHE_KEY); // Invalida la caché vieja
    res.json({ message: 'Task deleted', task: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
