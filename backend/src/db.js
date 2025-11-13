import mysql from 'mysql2/promise';

const DB_HOST = 'localhost';
const DB_USER = 'root';
const DB_PASS = 'root';
const DB_NAME = 'digital_mind';

export const pool = mysql.createPool({
  host: DB_HOST,
  user: DB_USER,
  password: DB_PASS,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

try {
  const connection = await pool.getConnection();
  console.log('Conectado ao banco de dados MySQL!');
  connection.release();
} catch (error) {
  console.log('Erro ao conectar com o banco de dados:');
  console.log('Verifique se:');
  console.log('1. MySQL está rodando');
  console.log('2. As credenciais estão corretas');
  console.log('3. O banco "digital_mind" existe');
  console.log('Erro detalhado:', error.message);
}