-- ============================================================================
-- Khatavahi v2 - PostgreSQL Full Database Schema & Initial Seed Data
-- Database Name: khatavahi_db
-- ============================================================================

-- 1. Create Database (Run this in default 'postgres' database if khatavahi_db does not exist yet)
-- CREATE DATABASE khatavahi_db;
-- \c khatavahi_db;

-- 2. Drop existing tables if re-creating from scratch
DROP TABLE IF EXISTS case_payments CASCADE;
DROP TABLE IF EXISTS loan_cases CASCADE;
DROP TABLE IF EXISTS expenses CASCADE;
DROP TABLE IF EXISTS team_members CASCADE;
DROP TABLE IF EXISTS users CASCADE;

-- 3. Create Users Table (Authentication & Accounts)
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role VARCHAR(50) DEFAULT 'admin',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Create Loan Cases Table
CREATE TABLE loan_cases (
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

-- 5. Create Case Payments Table (Ledger payments for Customer & Bank payouts)
CREATE TABLE case_payments (
    id VARCHAR(100) PRIMARY KEY,
    case_id VARCHAR(100) NOT NULL REFERENCES loan_cases(id) ON DELETE CASCADE,
    payout_type VARCHAR(20) NOT NULL, -- 'CUSTOMER' or 'BANK'
    amount NUMERIC(15, 2) NOT NULL,
    payment_date TIMESTAMP WITH TIME ZONE NOT NULL,
    mode VARCHAR(50) DEFAULT 'BANK TRANSFER',
    reference VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Create Expenses Table (Office & Company Expenses)
CREATE TABLE expenses (
    id VARCHAR(100) PRIMARY KEY,
    type VARCHAR(50) NOT NULL, -- 'OFFICE' or 'COMPANY'
    details VARCHAR(255) NOT NULL,
    amount NUMERIC(15, 2) NOT NULL,
    remarks VARCHAR(150),
    expense_date TIMESTAMP WITH TIME ZONE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Create Team Members Table
CREATE TABLE team_members (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(150) UNIQUE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for optimal performance
CREATE INDEX idx_loan_cases_stage ON loan_cases(stage);
CREATE INDEX idx_case_payments_case_id ON case_payments(case_id);
CREATE INDEX idx_expenses_type ON expenses(type);
CREATE INDEX idx_expenses_date ON expenses(expense_date);

-- ============================================================================
-- SEED INITIAL DATA
-- ============================================================================

-- Seed Default Admin User (Password: admin123)
INSERT INTO users (username, password_hash, full_name, role) VALUES 
('admin', '$2a$10$vwjqyMqEBnbHQ7rBlCxqP.0WciHsLbVTQaijUdlRRdUVi.aoaROI.', 'Admin User', 'admin');

-- Seed Initial Team Members
INSERT INTO team_members (id, name) VALUES
('staff-tushar', 'TUSHAR'),
('staff-pritesh', 'PRITESH'),
('staff-company', 'COMPANY');

-- Seed Initial Case
INSERT INTO loan_cases (id, no, case_name, customer_phone, cibil_score, loan_type, bank_name, loan_amount, stage, customer_payout_total, bank_payout_total, notes, created_at) VALUES
('case-1', 1, 'MANSI NAIK', '', NULL, 'OTHER', '', 0, 'DISBURSED', 21000.00, 1750.00, 'Add loan type, bank & amount details.', '2026-07-05T00:00:00.000Z');

-- Seed Initial Payments
INSERT INTO case_payments (id, case_id, payout_type, amount, payment_date, mode, reference) VALUES
('pay-seed-1', 'case-1', 'CUSTOMER', 21000.00, '2026-07-05T00:00:00.000Z', 'BANK TRANSFER', ''),
('pay-seed-2', 'case-1', 'BANK', 1750.00, '2026-07-06T00:00:00.000Z', 'BANK TRANSFER', '');

-- Seed Initial Expenses
INSERT INTO expenses (id, type, details, amount, remarks, expense_date) VALUES
('e1', 'OFFICE', 'MOBILE CHARGER', 650.00, 'TUSHAR', '2026-07-02T00:00:00.000Z'),
('e2', 'OFFICE', 'LIQUID + SUPDI', 95.00, 'TUSHAR', '2026-07-02T00:00:00.000Z'),
('e3', 'OFFICE', 'LOCK', 450.00, 'TUSHAR', '2026-07-03T00:00:00.000Z'),
('e4', 'OFFICE', 'EXTENSION PLUG', 900.00, 'TUSHAR', '2026-07-03T00:00:00.000Z'),
('e5', 'OFFICE', 'JIO FIBER', 5650.00, 'TUSHAR', '2026-07-04T00:00:00.000Z'),
('e6', 'OFFICE', 'DOUBLE TAPE + CELL', 170.00, 'TUSHAR', '2026-07-04T00:00:00.000Z'),
('e7', 'OFFICE', 'WATER BOTTLE', 300.00, 'TUSHAR', '2026-07-05T00:00:00.000Z'),
('e8', 'OFFICE', 'LIGHT BILL (MAY+JUNE)', 1798.00, 'TUSHAR', '2026-07-05T00:00:00.000Z'),
('e9', 'OFFICE', 'JULY RENT', 12500.00, 'TUSHAR', '2026-07-01T00:00:00.000Z'),
('e10', 'OFFICE', 'KAJU KATRI & LADU', 1740.00, 'TUSHAR', '2026-07-06T00:00:00.000Z'),
('e11', 'OFFICE', 'AC REPAIR', 9000.00, 'TUSHAR', '2026-07-07T00:00:00.000Z'),
('e12', 'OFFICE', 'WATER BILL (JUNE+JULY)', 800.00, 'TUSHAR', '2026-07-07T00:00:00.000Z'),
('e13', 'OFFICE', 'HAND WASH & POTA', 270.00, 'TUSHAR', '2026-07-08T00:00:00.000Z'),
('e14', 'OFFICE', 'OFFICE INTERIOR', 40101.00, 'PRITESH', '2026-06-20T00:00:00.000Z'),
('e15', 'OFFICE', 'CHAIR + SOFA', 26000.00, 'PRITESH', '2026-06-22T00:00:00.000Z'),
('e16', 'OFFICE', 'PC ACCESSORIES', 3500.00, 'PRITESH', '2026-06-25T00:00:00.000Z'),
('e17', 'OFFICE', 'OFFICE DEPOSIT', 37501.00, 'PRITESH', '2026-06-18T00:00:00.000Z'),
('e18', 'OFFICE', 'AC REPAIR', 1200.00, 'PRITESH', '2026-07-10T00:00:00.000Z'),
('e19', 'OFFICE', 'TEMPLE', 4200.00, 'PRITESH', '2026-07-11T00:00:00.000Z'),
('e20', 'OFFICE', 'SIM CARD', 400.00, 'PRITESH', '2026-07-11T00:00:00.000Z'),
('e21', 'COMPANY', 'AUGUST RENT', 12500.00, 'COMPANY', '2026-08-01T00:00:00.000Z');
