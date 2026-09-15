import express from 'express';
import cors from 'cors';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import pool from './db.js';
import { authenticateToken, generateToken } from './auth.js';
import { initDatabase } from './initDb.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function genId(prefix = 'id') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function fetchAllCasesData() {
  const casesRes = await pool.query(
    `SELECT * FROM loan_cases ORDER BY no ASC`
  );
  const paymentsRes = await pool.query(
    `SELECT * FROM case_payments ORDER BY payment_date DESC`
  );

  const paymentsMap = {};
  paymentsRes.rows.forEach((p) => {
    if (!paymentsMap[p.case_id]) paymentsMap[p.case_id] = { customer: [], bank: [] };
    const payObj = {
      id: p.id,
      amount: Number(p.amount) || 0,
      date: p.payment_date,
      mode: p.mode,
      reference: p.reference || '',
    };
    if (p.payout_type === 'CUSTOMER') paymentsMap[p.case_id].customer.push(payObj);
    else paymentsMap[p.case_id].bank.push(payObj);
  });

  return casesRes.rows.map((c) => {
    const custPays = (paymentsMap[c.id] && paymentsMap[c.id].customer) || [];
    const bankPays = (paymentsMap[c.id] && paymentsMap[c.id].bank) || [];
    return {
      id: c.id,
      no: c.no,
      caseName: c.case_name,
      customerPhone: c.customer_phone || '',
      cibilScore: c.cibil_score === 0 ? 0 : (c.cibil_score || ''),
      loanType: c.loan_type || 'OTHER',
      bankName: c.bank_name || '',
      loanAmount: Number(c.loan_amount) || 0,
      stage: c.stage || 'LOGIN',
      customerPayout: {
        total: Number(c.customer_payout_total) || 0,
        payments: custPays,
      },
      bankPayout: {
        total: Number(c.bank_payout_total) || 0,
        payments: bankPays,
      },
      notes: c.notes || '',
      createdAt: c.created_at,
    };
  });
}

// ---------------------------------------------------------------------------
// AUTH ROUTES
// ---------------------------------------------------------------------------

app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required.' });
    }

    const result = await pool.query(
      `SELECT * FROM users WHERE LOWER(username) = LOWER($1)`,
      [username.trim()]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const user = result.rows[0];
    const valid = await bcrypt.compare(password, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid username or password.' });
    }

    const token = generateToken({ id: user.id, username: user.username, role: user.role });
    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.full_name,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Internal server error during login.' });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`SELECT id, username, full_name, role FROM users WHERE id = $1`, [req.user.id]);
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }
    const user = result.rows[0];
    return res.json({
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      role: user.role,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to retrieve session info.' });
  }
});

app.post('/api/auth/change-password', authenticateToken, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Both current and new password are required.' });
    }
    const result = await pool.query(`SELECT * FROM users WHERE id = $1`, [req.user.id]);
    const user = result.rows[0];
    const valid = await bcrypt.compare(currentPassword, user.password_hash);
    if (!valid) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(newPassword, salt);
    await pool.query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, user.id]);
    return res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update password.' });
  }
});

// ---------------------------------------------------------------------------
// LOAN CASES ROUTES
// ---------------------------------------------------------------------------

app.get('/api/cases', authenticateToken, async (req, res) => {
  try {
    const cases = await fetchAllCasesData();
    return res.json(cases);
  } catch (err) {
    console.error('Error fetching cases:', err);
    return res.status(500).json({ error: 'Failed to fetch loan cases.' });
  }
});

app.post('/api/cases', authenticateToken, async (req, res) => {
  try {
    const { caseName, customerPhone, cibilScore, loanType, bankName, loanAmount, stage, customerPayout, bankPayout, notes } = req.body;
    if (!caseName) {
      return res.status(400).json({ error: 'Case name is required.' });
    }

    const maxNoRes = await pool.query(`SELECT COALESCE(MAX(no), 0) AS max_no FROM loan_cases`);
    const nextNo = parseInt(maxNoRes.rows[0].max_no, 10) + 1;
    const caseId = genId('case');
    const now = new Date().toISOString();

    const custTotal = Number(customerPayout?.total) || 0;
    const bankTotal = Number(bankPayout?.total) || 0;

    await pool.query(
      `INSERT INTO loan_cases (id, no, case_name, customer_phone, cibil_score, loan_type, bank_name, loan_amount, stage, customer_payout_total, bank_payout_total, notes, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13)`,
      [
        caseId,
        nextNo,
        caseName.trim().toUpperCase(),
        customerPhone?.trim() || '',
        cibilScore !== '' && cibilScore != null ? Number(cibilScore) : null,
        loanType || 'OTHER',
        bankName?.trim().toUpperCase() || '',
        Number(loanAmount) || 0,
        stage || 'LOGIN',
        custTotal,
        bankTotal,
        notes || '',
        now,
      ]
    );

    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Case created successfully.', cases: updatedCases });
  } catch (err) {
    console.error('Error creating case:', err);
    return res.status(500).json({ error: 'Failed to create loan case.' });
  }
});

app.put('/api/cases/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { caseName, customerPhone, cibilScore, loanType, bankName, loanAmount, stage, customerPayout, bankPayout, notes } = req.body;

    const custTotal = Number(customerPayout?.total) || 0;
    const bankTotal = Number(bankPayout?.total) || 0;

    await pool.query(
      `UPDATE loan_cases
       SET case_name = $1, customer_phone = $2, cibil_score = $3, loan_type = $4, bank_name = $5,
           loan_amount = $6, stage = $7, customer_payout_total = $8, bank_payout_total = $9,
           notes = $10, updated_at = NOW()
       WHERE id = $11`,
      [
        caseName.trim().toUpperCase(),
        customerPhone?.trim() || '',
        cibilScore !== '' && cibilScore != null ? Number(cibilScore) : null,
        loanType || 'OTHER',
        bankName?.trim().toUpperCase() || '',
        Number(loanAmount) || 0,
        stage || 'LOGIN',
        custTotal,
        bankTotal,
        notes || '',
        id,
      ]
    );

    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Case updated successfully.', cases: updatedCases });
  } catch (err) {
    console.error('Error updating case:', err);
    return res.status(500).json({ error: 'Failed to update case.' });
  }
});

app.patch('/api/cases/:id/stage', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { stage } = req.body;
    await pool.query(`UPDATE loan_cases SET stage = $1, updated_at = NOW() WHERE id = $2`, [stage, id]);
    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Stage updated.', cases: updatedCases });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update stage.' });
  }
});

app.delete('/api/cases/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM loan_cases WHERE id = $1`, [id]);
    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Case deleted.', cases: updatedCases });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete case.' });
  }
});

// Payments
app.post('/api/cases/:id/payments', authenticateToken, async (req, res) => {
  try {
    const { id: caseId } = req.params;
    const { payoutType, amount, date, mode, reference } = req.body; // payoutType: 'customerPayout' or 'bankPayout'

    if (!amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Valid payment amount is required.' });
    }

    const typeDb = payoutType === 'customerPayout' ? 'CUSTOMER' : 'BANK';
    const payId = genId('pay');
    const payDate = date ? new Date(date).toISOString() : new Date().toISOString();

    await pool.query(
      `INSERT INTO case_payments (id, case_id, payout_type, amount, payment_date, mode, reference)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [payId, caseId, typeDb, Number(amount), payDate, mode || 'BANK TRANSFER', reference?.trim() || '']
    );

    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Payment logged successfully.', cases: updatedCases });
  } catch (err) {
    console.error('Error logging payment:', err);
    return res.status(500).json({ error: 'Failed to log payment.' });
  }
});

app.delete('/api/cases/:caseId/payments/:paymentId', authenticateToken, async (req, res) => {
  try {
    const { paymentId } = req.params;
    await pool.query(`DELETE FROM case_payments WHERE id = $1`, [paymentId]);
    const updatedCases = await fetchAllCasesData();
    return res.json({ message: 'Payment deleted.', cases: updatedCases });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete payment.' });
  }
});

// ---------------------------------------------------------------------------
// EXPENSES ROUTES
// ---------------------------------------------------------------------------

app.get('/api/expenses', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC`);
    const expenses = result.rows.map((e) => ({
      id: e.id,
      type: e.type,
      details: e.details,
      amount: Number(e.amount) || 0,
      remarks: e.remarks || '',
      date: e.expense_date,
    }));
    return res.json(expenses);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch expenses.' });
  }
});

app.post('/api/expenses', authenticateToken, async (req, res) => {
  try {
    const { type, details, amount, remarks, date } = req.body;
    if (!details || !amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'Details and valid amount are required.' });
    }
    const id = genId('exp');
    const expDate = date ? new Date(date).toISOString() : new Date().toISOString();

    await pool.query(
      `INSERT INTO expenses (id, type, details, amount, remarks, expense_date)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, type || 'OFFICE', details.trim().toUpperCase(), Number(amount), remarks || '', expDate]
    );

    const result = await pool.query(`SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC`);
    const expenses = result.rows.map((e) => ({
      id: e.id,
      type: e.type,
      details: e.details,
      amount: Number(e.amount) || 0,
      remarks: e.remarks || '',
      date: e.expense_date,
    }));
    return res.json({ message: 'Expense added.', expenses });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to create expense.' });
  }
});

app.put('/api/expenses/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { type, details, amount, remarks, date } = req.body;

    await pool.query(
      `UPDATE expenses
       SET type = $1, details = $2, amount = $3, remarks = $4, expense_date = $5
       WHERE id = $6`,
      [type || 'OFFICE', details.trim().toUpperCase(), Number(amount), remarks || '', new Date(date).toISOString(), id]
    );

    const result = await pool.query(`SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC`);
    const expenses = result.rows.map((e) => ({
      id: e.id,
      type: e.type,
      details: e.details,
      amount: Number(e.amount) || 0,
      remarks: e.remarks || '',
      date: e.expense_date,
    }));
    return res.json({ message: 'Expense updated.', expenses });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to update expense.' });
  }
});

app.delete('/api/expenses/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM expenses WHERE id = $1`, [id]);
    const result = await pool.query(`SELECT * FROM expenses ORDER BY expense_date DESC, created_at DESC`);
    const expenses = result.rows.map((e) => ({
      id: e.id,
      type: e.type,
      details: e.details,
      amount: Number(e.amount) || 0,
      remarks: e.remarks || '',
      date: e.expense_date,
    }));
    return res.json({ message: 'Expense deleted.', expenses });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete expense.' });
  }
});

// ---------------------------------------------------------------------------
// TEAM ROUTES
// ---------------------------------------------------------------------------

app.get('/api/team', authenticateToken, async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM team_members ORDER BY name ASC`);
    const staff = result.rows.map((s) => ({ id: s.id, name: s.name }));
    return res.json(staff);
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch team members.' });
  }
});

app.post('/api/team', authenticateToken, async (req, res) => {
  try {
    const { name } = req.body;
    const cleanName = (name || '').trim().toUpperCase();
    if (!cleanName) {
      return res.status(400).json({ error: 'Team member name is required.' });
    }

    const check = await pool.query(`SELECT * FROM team_members WHERE name = $1`, [cleanName]);
    if (check.rowCount > 0) {
      return res.status(400).json({ error: 'That team member already exists.' });
    }

    const id = genId('staff');
    await pool.query(`INSERT INTO team_members (id, name) VALUES ($1, $2)`, [id, cleanName]);

    const result = await pool.query(`SELECT * FROM team_members ORDER BY name ASC`);
    const staff = result.rows.map((s) => ({ id: s.id, name: s.name }));
    return res.json({ message: 'Team member added.', staff });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to add team member.' });
  }
});

app.delete('/api/team/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    await pool.query(`DELETE FROM team_members WHERE id = $1`, [id]);
    const result = await pool.query(`SELECT * FROM team_members ORDER BY name ASC`);
    const staff = result.rows.map((s) => ({ id: s.id, name: s.name }));
    return res.json({ message: 'Team member removed.', staff });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to remove team member.' });
  }
});

// ---------------------------------------------------------------------------
// SETTINGS / BACKUP / RESTORE / RESET
// ---------------------------------------------------------------------------

app.get('/api/settings/backup', authenticateToken, async (req, res) => {
  try {
    const cases = await fetchAllCasesData();
    const expRes = await pool.query(`SELECT * FROM expenses ORDER BY expense_date DESC`);
    const expenses = expRes.rows.map((e) => ({
      id: e.id,
      type: e.type,
      details: e.details,
      amount: Number(e.amount) || 0,
      remarks: e.remarks || '',
      date: e.expense_date,
    }));
    const staffRes = await pool.query(`SELECT * FROM team_members ORDER BY name ASC`);
    const staff = staffRes.rows.map((s) => ({ id: s.id, name: s.name }));

    return res.json({
      exportedAt: new Date().toISOString(),
      version: 2,
      cases,
      expenses,
      staff,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Backup export failed.' });
  }
});

app.post('/api/settings/restore', authenticateToken, async (req, res) => {
  const client = await pool.connect();
  try {
    const { cases, expenses, staff } = req.body;
    if (!Array.isArray(cases) || !Array.isArray(expenses)) {
      return res.status(400).json({ error: 'Invalid backup format.' });
    }

    await client.query('BEGIN');
    await client.query('DELETE FROM case_payments');
    await client.query('DELETE FROM loan_cases');
    await client.query('DELETE FROM expenses');
    await client.query('DELETE FROM team_members');

    if (Array.isArray(staff)) {
      for (const s of staff) {
        if (s.name) {
          await client.query(`INSERT INTO team_members (id, name) VALUES ($1, $2)`, [s.id || genId('staff'), s.name.toUpperCase()]);
        }
      }
    }

    for (const c of cases) {
      const caseId = c.id || genId('case');
      await client.query(
        `INSERT INTO loan_cases (id, no, case_name, customer_phone, cibil_score, loan_type, bank_name, loan_amount, stage, customer_payout_total, bank_payout_total, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          caseId,
          Number(c.no) || 1,
          (c.caseName || 'UNNAMED').toUpperCase(),
          c.customerPhone || '',
          c.cibilScore !== '' && c.cibilScore != null ? Number(c.cibilScore) : null,
          c.loanType || 'OTHER',
          c.bankName || '',
          Number(c.loanAmount) || 0,
          c.stage || 'LOGIN',
          Number(c.customerPayout?.total) || 0,
          Number(c.bankPayout?.total) || 0,
          c.notes || '',
          c.createdAt || new Date().toISOString(),
        ]
      );

      const custPays = Array.isArray(c.customerPayout?.payments) ? c.customerPayout.payments : [];
      for (const p of custPays) {
        await client.query(
          `INSERT INTO case_payments (id, case_id, payout_type, amount, payment_date, mode, reference)
           VALUES ($1, $2, 'CUSTOMER', $3, $4, $5, $6)`,
          [p.id || genId('pay'), caseId, Number(p.amount) || 0, p.date || new Date().toISOString(), p.mode || 'BANK TRANSFER', p.reference || '']
        );
      }

      const bankPays = Array.isArray(c.bankPayout?.payments) ? c.bankPayout.payments : [];
      for (const p of bankPays) {
        await client.query(
          `INSERT INTO case_payments (id, case_id, payout_type, amount, payment_date, mode, reference)
           VALUES ($1, $2, 'BANK', $3, $4, $5, $6)`,
          [p.id || genId('pay'), caseId, Number(p.amount) || 0, p.date || new Date().toISOString(), p.mode || 'BANK TRANSFER', p.reference || '']
        );
      }
    }

    for (const e of expenses) {
      await client.query(
        `INSERT INTO expenses (id, type, details, amount, remarks, expense_date)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [e.id || genId('exp'), e.type || 'OFFICE', (e.details || '').toUpperCase(), Number(e.amount) || 0, e.remarks || '', e.date || new Date().toISOString()]
      );
    }

    await client.query('COMMIT');
    return res.json({ message: 'Backup restored successfully.' });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Restore failed:', err);
    return res.status(500).json({ error: 'Failed to restore backup.' });
  } finally {
    client.release();
  }
});

app.post('/api/settings/reset', authenticateToken, async (req, res) => {
  try {
    await pool.query('DELETE FROM case_payments');
    await pool.query('DELETE FROM loan_cases');
    await pool.query('DELETE FROM expenses');
    return res.json({ message: 'All cases and expenses cleared.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to clear data.' });
  }
});

// Serve frontend static build if dist directory exists
const distPath = path.join(__dirname, '../dist');
app.use(express.static(distPath));
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(distPath, 'index.html'), (err) => {
      if (err) res.status(404).send('Vite server running on dev mode');
    });
  }
});

// Start Server after DB check
initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Backend server running on http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
  });
