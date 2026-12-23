const express = require('express');
const path = require('path');
require('dotenv').config();
const db = require('./db');

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'frontend')));

// Lookup: Clients dropdown
app.get('/api/clients', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT client_id, client_name, company_name, email FROM clients ORDER BY client_name ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching clients:', err.message);
    res.status(500).json({ error: 'Failed to load clients.' });
  }
});

// Lookup: Categories dropdown
app.get('/api/categories', async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT category_id, category_name, description FROM categories ORDER BY category_name ASC'
    );
    res.json(rows);
  } catch (err) {
    console.error('Error fetching categories:', err.message);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// Summary stats for dashboard cards
app.get('/api/summary', async (req, res) => {
  try {
    const [[projectStats]] = await db.query(`
      SELECT
        COUNT(*) AS total_projects,
        COALESCE(SUM(total_amount), 0) AS total_value,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) AS completed_projects,
        SUM(CASE WHEN status IN ('Pending', 'In Progress') THEN 1 ELSE 0 END) AS active_projects
      FROM projects
    `);

    const [[paymentStats]] = await db.query(`
      SELECT COALESCE(SUM(amount_paid), 0) AS total_paid
      FROM payments
    `);

    const totalValue = Number(projectStats.total_value) || 0;
    const totalPaid = Number(paymentStats.total_paid) || 0;
    const pendingBalance = Math.max(0, totalValue - totalPaid);

    res.json({
      total_projects: Number(projectStats.total_projects) || 0,
      completed_projects: Number(projectStats.completed_projects) || 0,
      active_projects: Number(projectStats.active_projects) || 0,
      total_earnings: totalPaid,
      pending_balance: pendingBalance
    });
  } catch (err) {
    console.error('Error computing summary:', err.message);
    res.status(500).json({ error: 'Failed to load summary metrics.' });
  }
});

// READ: All projects with LEFT JOIN across clients, categories, deliverables, and payments
app.get('/api/projects', async (req, res) => {
  try {
    const { category_id, status } = req.query;
    const conditions = [];
    const params = [];

    if (category_id && category_id !== 'all') {
      conditions.push('p.category_id = ?');
      params.push(Number(category_id));
    }

    if (status && status !== 'all') {
      conditions.push('p.status = ?');
      params.push(status);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

    const sql = `
      SELECT
        p.project_id,
        p.client_id,
        p.category_id,
        p.project_title,
        DATE_FORMAT(p.deadline, '%Y-%m-%d') AS deadline,
        p.total_amount,
        p.status,
        c.client_name,
        c.company_name,
        cat.category_name,
        COALESCE(pay.amount_paid, 0) AS amount_paid,
        COALESCE(pay.payment_status, 'Pending') AS payment_status,
        COALESCE(deliv.total_deliverables, 0) AS total_deliverables,
        COALESCE(deliv.completed_deliverables, 0) AS completed_deliverables
      FROM projects p
      LEFT JOIN clients c ON p.client_id = c.client_id
      LEFT JOIN categories cat ON p.category_id = cat.category_id
      LEFT JOIN (
        SELECT
          project_id,
          SUM(amount_paid) AS amount_paid,
          MAX(payment_status) AS payment_status
        FROM payments
        GROUP BY project_id
      ) pay ON p.project_id = pay.project_id
      LEFT JOIN (
        SELECT
          project_id,
          COUNT(*) AS total_deliverables,
          SUM(CASE WHEN is_completed = TRUE THEN 1 ELSE 0 END) AS completed_deliverables
        FROM deliverables
        GROUP BY project_id
      ) deliv ON p.project_id = deliv.project_id
      ${whereClause}
      ORDER BY p.deadline ASC, p.project_id DESC
    `;

    const [rows] = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    console.error('Error fetching projects:', err.message);
    res.status(500).json({ error: 'Failed to retrieve projects.' });
  }
});

// CREATE: Insert new project and initial payment record
app.post('/api/projects', async (req, res) => {
  const {
    client_id,
    category_id,
    project_title,
    deadline,
    total_amount,
    status,
    amount_paid = 0,
    payment_method = 'Bank Transfer'
  } = req.body;

  if (!client_id || !category_id || !project_title || !deadline || total_amount === undefined) {
    return res.status(400).json({ error: 'Please provide all required project fields.' });
  }

  const numericTotal = Number(total_amount);
  const numericPaid = Math.max(0, Number(amount_paid) || 0);

  let derivedPaymentStatus = 'Pending';
  if (numericPaid >= numericTotal && numericTotal > 0) {
    derivedPaymentStatus = 'Paid';
  } else if (numericPaid > 0) {
    derivedPaymentStatus = 'Partial';
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [projectResult] = await connection.query(
      `INSERT INTO projects (client_id, category_id, project_title, deadline, total_amount, status)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        Number(client_id),
        Number(category_id),
        String(project_title).trim(),
        deadline,
        numericTotal,
        status || 'In Progress'
      ]
    );

    const newProjectId = projectResult.insertId;

    await connection.query(
      `INSERT INTO payments (project_id, payment_date, amount_paid, payment_method, payment_status)
       VALUES (?, CURDATE(), ?, ?, ?)`,
      [newProjectId, numericPaid, payment_method, derivedPaymentStatus]
    );

    await connection.commit();
    res.status(201).json({ message: 'Project created successfully.', project_id: newProjectId });
  } catch (err) {
    await connection.rollback();
    console.error('Error creating project:', err.message);
    res.status(500).json({ error: 'Failed to create project.' });
  } finally {
    connection.release();
  }
});

// UPDATE: Update existing project and payment balance
app.put('/api/projects/:id', async (req, res) => {
  const projectId = Number(req.params.id);
  const {
    client_id,
    category_id,
    project_title,
    deadline,
    total_amount,
    status,
    amount_paid = 0,
    payment_method = 'Bank Transfer'
  } = req.body;

  if (!projectId || !client_id || !category_id || !project_title || !deadline || total_amount === undefined) {
    return res.status(400).json({ error: 'Invalid project update payload.' });
  }

  const numericTotal = Number(total_amount);
  const numericPaid = Math.max(0, Number(amount_paid) || 0);

  let derivedPaymentStatus = 'Pending';
  if (numericPaid >= numericTotal && numericTotal > 0) {
    derivedPaymentStatus = 'Paid';
  } else if (numericPaid > 0) {
    derivedPaymentStatus = 'Partial';
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [updateResult] = await connection.query(
      `UPDATE projects
       SET client_id = ?, category_id = ?, project_title = ?, deadline = ?, total_amount = ?, status = ?
       WHERE project_id = ?`,
      [
        Number(client_id),
        Number(category_id),
        String(project_title).trim(),
        deadline,
        numericTotal,
        status || 'In Progress',
        projectId
      ]
    );

    if (updateResult.affectedRows === 0) {
      await connection.rollback();
      return res.status(404).json({ error: 'Project not found.' });
    }

    const [existingPayments] = await connection.query(
      'SELECT payment_id FROM payments WHERE project_id = ? ORDER BY payment_id ASC LIMIT 1',
      [projectId]
    );

    if (existingPayments.length > 0) {
      await connection.query(
        `UPDATE payments
         SET amount_paid = ?, payment_method = ?, payment_status = ?, payment_date = CURDATE()
         WHERE payment_id = ?`,
        [numericPaid, payment_method, derivedPaymentStatus, existingPayments[0].payment_id]
      );
    } else {
      await connection.query(
        `INSERT INTO payments (project_id, payment_date, amount_paid, payment_method, payment_status)
         VALUES (?, CURDATE(), ?, ?, ?)`,
        [projectId, numericPaid, payment_method, derivedPaymentStatus]
      );
    }

    await connection.commit();
    res.json({ message: 'Project updated successfully.' });
  } catch (err) {
    await connection.rollback();
    console.error('Error updating project:', err.message);
    res.status(500).json({ error: 'Failed to update project.' });
  } finally {
    connection.release();
  }
});

// DELETE: Remove project record
app.delete('/api/projects/:id', async (req, res) => {
  const projectId = Number(req.params.id);
  try {
    const [result] = await db.query('DELETE FROM projects WHERE project_id = ?', [projectId]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Project not found.' });
    }
    res.json({ message: 'Project deleted successfully.' });
  } catch (err) {
    console.error('Error deleting project:', err.message);
    res.status(500).json({ error: 'Failed to delete project.' });
  }
});

app.listen(PORT, () => {
  console.log(`WorkStreamly server running at http://localhost:${PORT}`);
});