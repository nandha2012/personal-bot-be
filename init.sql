-- Initialize database for personal-bot with pgvector support
-- This file will be executed when the PostgreSQL container starts

-- Create database if it doesn't exist
SELECT 'CREATE DATABASE personal_bot' 
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'personal_bot')\gexec

-- Connect to the database
\c personal_bot;

-- Create extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- Verify pgvector installation
SELECT vector_version();

-- This file can be extended with initial data or additional setup
-- Prisma will handle the actual table creation