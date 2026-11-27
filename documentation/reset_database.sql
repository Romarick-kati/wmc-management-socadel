-- DANGER: erases ALL project data. Use before a clean presentation, then run:
--   php spark migrate
--   php spark db:seed UserSeeder
DROP DATABASE IF EXISTS wmc_socadel;
CREATE DATABASE wmc_socadel CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
