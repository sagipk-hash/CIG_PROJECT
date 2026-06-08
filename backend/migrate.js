require('dotenv').config();
const fs = require('fs');
const { Pool } = require('pg');

// This automatically grabs your PGUSER, PGPASSWORD, etc. from .env!
const pool = new Pool(); 

async function buildDatabase() {
  try {
    console.log("Reading blueprints from schema.sql...");
    const schema = fs.readFileSync('./db/schema.sql', 'utf-8');
    
    console.log("Building tables...");
    await pool.query(schema);
    
    console.log("✅ Success! All tables built. You can now log in.");
  } catch (err) {
    console.error("❌ Error building database:", err.message);
  } finally {
    pool.end();
  }
}

buildDatabase();