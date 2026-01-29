-- Add multi-roles and new accounting model

ALTER TABLE users MODIFY role ENUM('admin','research','promo','top') NOT NULL;

CREATE TABLE IF NOT EXISTS user_roles (
  user_id INT NOT NULL,
  role ENUM('admin','research','promo','top') NOT NULL,
  PRIMARY KEY (user_id, role),
  CONSTRAINT fk_user_roles_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO user_roles (user_id, role)
SELECT id, role FROM users;

ALTER TABLE employees MODIFY department ENUM('research','promo','top') NULL;

CREATE TABLE IF NOT EXISTS contractors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(255) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS expense_categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  target_type ENUM('project','overhead','both') NOT NULL,
  requires_contractor BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO expense_categories (name, target_type, requires_contractor) VALUES
  ('??????? ?? ??????', 'project', 0),
  ('???????? ??????????', 'project', 1),
  ('??????????', 'project', 1),
  ('????????????', 'both', 0),
  ('??/????????/???????', 'overhead', 0),
  ('????????????????? (????/??????/?????)', 'overhead', 0);

RENAME TABLE transactions TO transactions_old;

CREATE TABLE transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  department ENUM('research','promo','top') NOT NULL,
  target_type ENUM('project','overhead') NOT NULL,
  project_id INT NULL,
  category_id INT NOT NULL,
  contractor_id INT NULL,
  source ENUM('cashbox','bank','other') NOT NULL DEFAULT 'cashbox',
  amount DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'RUB',
  occurred_at DATE NOT NULL,
  description TEXT NULL,
  created_by_user_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NULL,
  CONSTRAINT fk_tx_project FOREIGN KEY (project_id) REFERENCES projects(id),
  CONSTRAINT fk_tx_category FOREIGN KEY (category_id) REFERENCES expense_categories(id),
  CONSTRAINT fk_tx_contractor FOREIGN KEY (contractor_id) REFERENCES contractors(id),
  CONSTRAINT fk_tx_created_by FOREIGN KEY (created_by_user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_tx_date ON transactions (occurred_at);
CREATE INDEX idx_tx_project ON transactions (project_id, occurred_at);
CREATE INDEX idx_tx_dept ON transactions (department, occurred_at);
CREATE INDEX idx_tx_category ON transactions (category_id, occurred_at);

INSERT INTO transactions (department, target_type, project_id, category_id, amount, currency, occurred_at, description, created_by_user_id, created_at)
SELECT
  department,
  'project',
  project_id,
  (SELECT id FROM expense_categories WHERE name = '??????? ?? ??????' LIMIT 1),
  CASE WHEN type = 'income' THEN amount ELSE -amount END,
  currency,
  occurred_at,
  description,
  created_by_user_id,
  created_at
FROM transactions_old;

DROP TABLE transactions_old;
