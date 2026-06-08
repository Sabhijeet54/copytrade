#!/usr/bin/env node

/**
 * Push Prisma schema to Supabase database
 * This script handles Prisma 7's configuration requirements
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const envPath = path.join(__dirname, '.env.local');

// Load environment variables
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, 'utf-8');
  envContent.split('\n').forEach((line) => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      const [, key, value] = match;
      if (key && !key.startsWith('#')) {
        process.env[key.trim()] = value.trim().replace(/^["']|["']$/g, '');
      }
    }
  });
}

console.log('🚀 Pushing Prisma schema to Supabase...\n');

// Check for required env vars
if (!process.env.DATABASE_URL) {
  console.error('❌ DATABASE_URL not set in .env.local');
  process.exit(1);
}

if (!process.env.DIRECT_URL) {
  console.error('❌ DIRECT_URL not set in .env.local');
  process.exit(1);
}

try {
  console.log('📤 Pushing schema...');
  const result = execSync('npx prisma db push --accept-data-loss --force-reset', {
    stdio: 'inherit',
    env: process.env,
  });
  console.log('\n✅ Schema pushed successfully!');
} catch (error) {
  console.error('\n❌ Failed to push schema');
  process.exit(1);
}
