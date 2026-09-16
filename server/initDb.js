import pg from 'pg';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const { Client } = pg;

const targetConnectionString = process.env.DATABASE_URL || 'postgresql://postgres:admin123@localhost:5433/khatavahi_db';
let defaultConnectionString = 'postgresql://postgres:admin123@localhost:5433/postgres';
let targetDbName = 'khatavahi_db';
try {
  const parsedUrl = new URL(targetConnectionString);
  targetDbName = parsedUrl.pathname.replace(/^\//, '') || 'khatavahi_db';
  parsedUrl.pathname = '/postgres';
  defaultConnectionString = parsedUrl.toString();
} catch (e) {
  // fallback to defaults
}

export async function initDatabase() {
  console.log('--- Initializing PostgreSQL Database ---');

  // Step 1: Ensure database exists
  try {
    const rootClient = new Client({ connectionString: defaultConnectionString });
    await rootClient.connect();
    const res = await rootClient.query(`SELECT 1 FROM pg_database WHERE datname = $1`, [targetDbName]);
    if (res.rowCount === 0) {
      console.log(`Database '${targetDbName}' does not exist. Creating now...`);
      await rootClient.query(`CREATE DATABASE "${targetDbName}"`);
      console.log(`Database '${targetDbName}' created successfully.`);
    } else {
      console.log(`Database '${targetDbName}' already exists.`);
    }
    await rootClient.end();
  } catch (err) {
    console.error('Warning/Error during DB existence check:', err.message);
  }

  // Step 2: Connect to target database and create tables
  const dbClient = new Client({ connectionString: targetConnectionString });
  await dbClient.connect();

  await dbClient.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      username VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      full_name VARCHAR(150) NOT NULL,
      role VARCHAR(50) DEFAULT 'admin',
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS loan_cases (
      id VARCHAR(100) PRIMARY KEY,
      no INT NOT NULL,
      case_name VARCHAR(255) NOT NULL,
      customer_phone VARCHAR(50),
      cibil_score INT,
      loan_type VARCHAR(100) DEFAULT 'OTHER',
      bank_name VARCHAR(150),
      loan_amount NUMERIC(15, 2) DEFAULT 0.00,
      stage VARCHAR(50) DEFAULT 'LOGIN',
      customer_payout_total NUMERIC(15, 2) DEFAULT 0.00,
      bank_payout_total NUMERIC(15, 2) DEFAULT 0.00,
      notes TEXT,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS case_payments (
      id VARCHAR(100) PRIMARY KEY,
      case_id VARCHAR(100) REFERENCES loan_cases(id) ON DELETE CASCADE,
      payout_type VARCHAR(20) NOT NULL, -- 'CUSTOMER' or 'BANK'
      amount NUMERIC(15, 2) NOT NULL,
      payment_date TIMESTAMP WITH TIME ZONE NOT NULL,
      mode VARCHAR(50) DEFAULT 'BANK TRANSFER',
      reference VARCHAR(255),
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id VARCHAR(100) PRIMARY KEY,
      type VARCHAR(50) NOT NULL, -- 'OFFICE' or 'COMPANY'
      details VARCHAR(255) NOT NULL,
      amount NUMERIC(15, 2) NOT NULL,
      remarks VARCHAR(150),
      expense_date TIMESTAMP WITH TIME ZONE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id VARCHAR(100) PRIMARY KEY,
      name VARCHAR(150) UNIQUE NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    );
  `);

  console.log('Database tables created/verified.');

  // Step 3: Seed admin user if not existing
  const userCheck = await dbClient.query(`SELECT COUNT(*) FROM users`);
  if (parseInt(userCheck.rows[0].count, 10) === 0) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('admin123', salt);
    await dbClient.query(
      `INSERT INTO users (username, password_hash, full_name, role) VALUES ($1, $2, $3, $4)`,
      ['admin', hash, 'Admin User', 'admin']
    );
    console.log('Created default admin user: admin / admin123');
  }

  // Step 4: Seed default staff if empty
  const staffCheck = await dbClient.query(`SELECT COUNT(*) FROM team_members`);
  if (parseInt(staffCheck.rows[0].count, 10) === 0) {
    const seedStaff = [
      { id: 'staff-tushar', name: 'TUSHAR' },
      { id: 'staff-pritesh', name: 'PRITESH' },
      { id: 'staff-company', name: 'COMPANY' }
    ];
    for (const s of seedStaff) {
      await dbClient.query(
        `INSERT INTO team_members (id, name) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [s.id, s.name]
      );
    }
    console.log('Seeded initial team members.');
  }

  // Step 5: Seed initial cases if empty
  const casesCheck = await dbClient.query(`SELECT COUNT(*) FROM loan_cases`);
  if (parseInt(casesCheck.rows[0].count, 10) === 0) {
    const seedCases = [
      {
        id: 'case-1',
        no: 1,
        caseName: 'MANSI NAIK',
        customerPhone: '',
        cibilScore: null,
        loanType: 'OTHER',
        bankName: '',
        loanAmount: 0,
        stage: 'DISBURSED',
        custTotal: 21000,
        bankTotal: 1750,
        notes: 'Add loan type, bank & amount details.',
        createdAt: '2026-07-05T00:00:00.000Z',
        payments: [
          { id: 'pay-seed-1', caseId: 'case-1', type: 'CUSTOMER', amount: 21000, date: '2026-07-05T00:00:00.000Z', mode: 'BANK TRANSFER', ref: '' },
          { id: 'pay-seed-2', caseId: 'case-1', type: 'BANK', amount: 1750, date: '2026-07-06T00:00:00.000Z', mode: 'BANK TRANSFER', ref: '' }
        ]
      }
    ];
    for (const c of seedCases) {
      await dbClient.query(
        `INSERT INTO loan_cases (id, no, case_name, customer_phone, cibil_score, loan_type, bank_name, loan_amount, stage, customer_payout_total, bank_payout_total, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [c.id, c.no, c.caseName, c.customerPhone, c.cibilScore, c.loanType, c.bankName, c.loanAmount, c.stage, c.custTotal, c.bankTotal, c.notes, c.createdAt]
      );
      for (const p of c.payments) {
        await dbClient.query(
          `INSERT INTO case_payments (id, case_id, payout_type, amount, payment_date, mode, reference)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [p.id, p.caseId, p.type, p.amount, p.date, p.mode, p.ref]
        );
      }
    }
    console.log('Seeded initial cases and payments.');
  }

  // Step 6: Seed initial expenses if empty
  const expensesCheck = await dbClient.query(`SELECT COUNT(*) FROM expenses`);
  if (parseInt(expensesCheck.rows[0].count, 10) === 0) {
    const seedExpenses = [
      { id: 'e1', type: 'OFFICE', details: 'MOBILE CHARGER', amount: 650, remarks: 'TUSHAR', date: '2026-07-02T00:00:00.000Z' },
      { id: 'e2', type: 'OFFICE', details: 'LIQUID + SUPDI', amount: 95, remarks: 'TUSHAR', date: '2026-07-02T00:00:00.000Z' },
      { id: 'e3', type: 'OFFICE', details: 'LOCK', amount: 450, remarks: 'TUSHAR', date: '2026-07-03T00:00:00.000Z' },
      { id: 'e4', type: 'OFFICE', details: 'EXTENSION PLUG', amount: 900, remarks: 'TUSHAR', date: '2026-07-03T00:00:00.000Z' },
      { id: 'e5', type: 'OFFICE', details: 'JIO FIBER', amount: 5650, remarks: 'TUSHAR', date: '2026-07-04T00:00:00.000Z' },
      { id: 'e6', type: 'OFFICE', details: 'DOUBLE TAPE + CELL', amount: 170, remarks: 'TUSHAR', date: '2026-07-04T00:00:00.000Z' },
      { id: 'e7', type: 'OFFICE', details: 'WATER BOTTLE', amount: 300, remarks: 'TUSHAR', date: '2026-07-05T00:00:00.000Z' },
      { id: 'e8', type: 'OFFICE', details: 'LIGHT BILL (MAY+JUNE)', amount: 1798, remarks: 'TUSHAR', date: '2026-07-05T00:00:00.000Z' },
      { id: 'e9', type: 'OFFICE', details: 'JULY RENT', amount: 12500, remarks: 'TUSHAR', date: '2026-07-01T00:00:00.000Z' },
      { id: 'e10', type: 'OFFICE', details: 'KAJU KATRI & LADU', amount: 1740, remarks: 'TUSHAR', date: '2026-07-06T00:00:00.000Z' },
      { id: 'e11', type: 'OFFICE', details: 'AC REPAIR', amount: 9000, remarks: 'TUSHAR', date: '2026-07-07T00:00:00.000Z' },
      { id: 'e12', type: 'OFFICE', details: 'WATER BILL (JUNE+JULY)', amount: 800, remarks: 'TUSHAR', date: '2026-07-07T00:00:00.000Z' },
      { id: 'e13', type: 'OFFICE', details: 'HAND WASH & POTA', amount: 270, remarks: 'TUSHAR', date: '2026-07-08T00:00:00.000Z' },
      { id: 'e14', type: 'OFFICE', details: 'OFFICE INTERIOR', amount: 40101, remarks: 'PRITESH', date: '2026-06-20T00:00:00.000Z' },
      { id: 'e15', type: 'OFFICE', details: 'CHAIR + SOFA', amount: 26000, remarks: 'PRITESH', date: '2026-06-22T00:00:00.000Z' },
      { id: 'e16', type: 'OFFICE', details: 'PC ACCESSORIES', amount: 3500, remarks: 'PRITESH', date: '2026-06-25T00:00:00.000Z' },
      { id: 'e17', type: 'OFFICE', details: 'OFFICE DEPOSIT', amount: 37501, remarks: 'PRITESH', date: '2026-06-18T00:00:00.000Z' },
      { id: 'e18', type: 'OFFICE', details: 'AC REPAIR', amount: 1200, remarks: 'PRITESH', date: '2026-07-10T00:00:00.000Z' },
      { id: 'e19', type: 'OFFICE', details: 'TEMPLE', amount: 4200, remarks: 'PRITESH', date: '2026-07-11T00:00:00.000Z' },
      { id: 'e20', type: 'OFFICE', details: 'SIM CARD', amount: 400, remarks: 'PRITESH', date: '2026-07-11T00:00:00.000Z' },
      { id: 'e21', type: 'COMPANY', details: 'AUGUST RENT', amount: 12500, remarks: 'COMPANY', date: '2026-08-01T00:00:00.000Z' }
    ];
    for (const e of seedExpenses) {
      await dbClient.query(
        `INSERT INTO expenses (id, type, details, amount, remarks, expense_date)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [e.id, e.type, e.details, e.amount, e.remarks, e.date]
      );
    }
    console.log('Seeded initial expenses.');
  }

  await dbClient.end();
  console.log('--- PostgreSQL Initialization Completed ---');
}

if (process.argv[1].endsWith('initDb.js')) {
  initDatabase().then(() => process.exit(0)).catch((err) => {
    console.error('Database initialization failed:', err);
    process.exit(1);
  });
}
