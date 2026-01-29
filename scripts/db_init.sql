CREATE DATABASE cost_portal CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'cost_app'@'%' IDENTIFIED BY '<PASSWORD>';
GRANT ALL PRIVILEGES ON cost_portal.* TO 'cost_app'@'%';
