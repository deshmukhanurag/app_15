const express = require('express');
const db = require('../db');
const { pendoTrack } = require('../lib/pendo');

const router = express.Router();
const PRIORITIES = ['low', 'medium', 'high'];

function getOwnedTask(taskId, userId) {
  return db.prepare('SELECT * FROM tasks WHERE id = ? AND user_id = ?').get(taskId, userId);
}

router.get('/', (req, res) => {
  const filter = req.query.filter || 'all';
  const userId = req.session.userId;

  let where = 'user_id = ?';
  const params = [userId];
  if (filter === 'active') where += ' AND completed = 0';
  else if (filter === 'completed') where += ' AND completed = 1';
  else if (filter === 'high') where += " AND priority = 'high'";

  const tasks = db.prepare(
    `SELECT * FROM tasks WHERE ${where} ORDER BY pinned DESC, completed ASC, due_date IS NULL, due_date ASC, created_at DESC`
  ).all(...params);

  const counts = db.prepare(`
    SELECT
      SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) AS active,
      SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completed,
      SUM(CASE WHEN priority = 'high' THEN 1 ELSE 0 END) AS high,
      COUNT(*) AS total
    FROM tasks WHERE user_id = ?
  `).get(userId);

  res.render('tasks/index', {
    title: 'My tasks',
    tasks,
    filter,
    counts,
    error: null,
    form: { title: '', description: '', priority: 'medium', due_date: '' },
  });
});

router.post('/', (req, res) => {
  const userId = req.session.userId;
  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim() || null;
  const priority = PRIORITIES.includes(req.body.priority) ? req.body.priority : 'medium';
  const due_date = (req.body.due_date || '').trim() || null;

  if (!title) {
    const tasks = db.prepare('SELECT * FROM tasks WHERE user_id = ? ORDER BY completed ASC, created_at DESC').all(userId);
    const counts = db.prepare(`
      SELECT
        SUM(CASE WHEN completed = 0 THEN 1 ELSE 0 END) AS active,
        SUM(CASE WHEN completed = 1 THEN 1 ELSE 0 END) AS completed,
        SUM(CASE WHEN priority = 'high' THEN 1 ELSE 0 END) AS high,
        COUNT(*) AS total
      FROM tasks WHERE user_id = ?
    `).get(userId);
    return res.status(400).render('tasks/index', {
      title: 'My tasks',
      tasks,
      filter: 'all',
      counts,
      error: 'Task title is required.',
      form: { title, description: description || '', priority, due_date: due_date || '' },
    });
  }

  db.prepare(`
    INSERT INTO tasks (user_id, title, description, priority, due_date)
    VALUES (?, ?, ?, ?, ?)
  `).run(userId, title, description, priority, due_date);

  pendoTrack('task_created', userId, {
    priority: priority,
    has_due_date: Boolean(due_date),
    has_description: Boolean(description),
  });

  req.session.flash = { type: 'success', message: 'Task created.' };
  res.redirect('/tasks');
});

router.post('/sync-calendar', (req, res) => {
  pendoTrack('calendar_sync_triggered', req.session.userId, {});

  req.session.flash = { type: 'success', message: 'Synced to calendar.' };
  res.redirect(req.get('Referrer') || '/tasks');
});

router.get('/:id/edit', (req, res) => {
  const task = getOwnedTask(req.params.id, req.session.userId);
  if (!task) return res.redirect('/tasks');
  res.render('tasks/edit', { title: 'Edit task', task, error: null });
});

router.post('/:id/pin', (req, res) => {
  const userId = req.session.userId;
  const task = getOwnedTask(req.params.id, userId);
  if (!task) return res.redirect('/tasks');

  const newPinned = task.pinned ? 0 : 1;
  db.prepare('UPDATE tasks SET pinned = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?')
    .run(newPinned, task.id, userId);

  pendoTrack('task_pin_toggled', userId, {
    taskId: String(task.id),
    new_pinned_state: Boolean(newPinned),
    priority: task.priority,
    is_completed: Boolean(task.completed),
  });

  res.redirect(req.get('Referrer') || '/tasks');
});

router.post('/:id/done', (req, res) => {
  const userId = req.session.userId;
  const task = getOwnedTask(req.params.id, userId);
  if (!task) return res.redirect('/tasks');

  const newCompleted = task.completed ? 0 : 1;
  db.prepare('UPDATE tasks SET completed = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?')
    .run(newCompleted, task.id, userId);

  pendoTrack('task_completion_toggled', userId, {
    taskId: String(task.id),
    new_status: newCompleted ? 'completed' : 'active',
    priority: task.priority,
    had_due_date: Boolean(task.due_date),
    was_pinned: Boolean(task.pinned),
  });

  res.redirect(req.get('Referrer') || '/tasks');
});

router.post('/:id', (req, res) => {
  const userId = req.session.userId;
  const task = getOwnedTask(req.params.id, userId);
  if (!task) return res.redirect('/tasks');

  const title = (req.body.title || '').trim();
  const description = (req.body.description || '').trim() || null;
  const priority = PRIORITIES.includes(req.body.priority) ? req.body.priority : 'medium';
  const due_date = (req.body.due_date || '').trim() || null;

  if (!title) {
    return res.status(400).render('tasks/edit', {
      title: 'Edit task',
      task: { ...task, title, description, priority, due_date },
      error: 'Task title is required.',
    });
  }

  db.prepare(`
    UPDATE tasks
    SET title = ?, description = ?, priority = ?, due_date = ?, updated_at = CURRENT_TIMESTAMP
    WHERE id = ? AND user_id = ?
  `).run(title, description, priority, due_date, task.id, userId);

  pendoTrack('task_updated', userId, {
    taskId: String(task.id),
    priority: priority,
    has_due_date: Boolean(due_date),
    has_description: Boolean(description),
    priority_changed: task.priority !== priority,
    due_date_changed: (task.due_date || '') !== (due_date || ''),
  });

  req.session.flash = { type: 'success', message: 'Task updated.' };
  res.redirect('/tasks');
});

router.post('/:id/delete', (req, res) => {
  const userId = req.session.userId;
  const task = getOwnedTask(req.params.id, userId);
  if (!task) return res.redirect('/tasks');

  db.prepare('DELETE FROM tasks WHERE id = ? AND user_id = ?').run(task.id, userId);

  pendoTrack('task_deleted', userId, {
    taskId: String(task.id),
    priority: task.priority,
    was_completed: Boolean(task.completed),
    was_pinned: Boolean(task.pinned),
    had_due_date: Boolean(task.due_date),
  });

  req.session.flash = { type: 'success', message: 'Task deleted.' };
  res.redirect('/tasks');
});

module.exports = router;
