-- Silbato · provisión inicial de base de datos
-- Uso (servidor compartido): mysql -u root -p < deploy/db/init/01-database.sql

CREATE DATABASE IF NOT EXISTS silbato
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS 'silbato'@'%' IDENTIFIED BY 'silbato';
GRANT ALL PRIVILEGES ON silbato.* TO 'silbato'@'%';
FLUSH PRIVILEGES;
