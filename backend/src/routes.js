import express from 'express';
import { pool } from './db.js';
import { hashPassword, comparePassword, signToken, authMiddleware } from './auth.js';

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ 
      status: 'OK', 
      database: 'Conectado',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    res.status(500).json({ 
      status: 'ERROR', 
      database: 'Desconectado',
      error: error.message 
    });
  }
});

// Registro
router.post('/auth/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    console.log('📝 Tentando registrar:', email);
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const [rows] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (rows.length) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }

    // Criar usuário
    const hash = await hashPassword(password);
    const [result] = await pool.query(
      'INSERT INTO users (email, password_hash, name, questionnaire_data) VALUES (?, ?, ?, ?)',
      [email, hash, name || '', JSON.stringify({})]
    );
    
    const user = { 
      id: result.insertId, 
      email, 
      name: name || '',
      role: 'user',
      mood: 5,
      questionnaire_data: {}
    };
    
    const token = signToken(user);
    console.log('✅ Usuário registrado:', user.id);
    
    res.json({ token, user });
  } catch (e) {
    console.error('❌ Erro no registro:', e);
    res.status(500).json({ error: 'Erro ao registrar' });
  }
});

// Login
router.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    console.log('🔐 Tentando login:', email);
    
    const [rows] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
    if (!rows.length) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }
    
    const user = rows[0];
    const ok = await comparePassword(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    let questionnaire_data = {};
    try {
      questionnaire_data = user.questionnaire_data ? JSON.parse(user.questionnaire_data) : {};
    } catch (e) {
      console.log('⚠️ Erro ao parsear questionnaire_data, usando objeto vazio');
      questionnaire_data = {};
    }

    const token = signToken({ 
      id: user.id, 
      email: user.email, 
      name: user.name,
      role: user.role 
    });
    
    console.log('✅ Login bem-sucedido:', user.id);
    
    res.json({ 
      token, 
      user: { 
        id: user.id, 
        email: user.email, 
        name: user.name, 
        bio: user.bio || '',
        mood: user.mood || 5,
        role: user.role || 'user',
        questionnaire_data 
      }
    });
  } catch (e) {
    console.error('❌ Erro no login:', e);
    res.status(500).json({ error: 'Erro no login' });
  }
});

// Perfil do usuário
router.get('/me', authMiddleware, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT id, email, name, bio, mood, role, questionnaire_data FROM users WHERE id = ?', 
      [req.user.id]
    );
    
    if (!rows.length) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    
    const user = rows[0];
    
    let questionnaire_data = {};
    try {
      questionnaire_data = user.questionnaire_data ? JSON.parse(user.questionnaire_data) : {};
    } catch (e) {
      console.log('⚠️ Erro ao parsear questionnaire_data, usando objeto vazio');
      questionnaire_data = {};
    }
    
    user.questionnaire_data = questionnaire_data;
    res.json(user);
  } catch (e) {
    console.error('❌ Erro ao carregar perfil:', e);
    res.status(500).json({ error: 'Erro ao carregar perfil' });
  }
});

// Atualizar perfil
router.put('/me', authMiddleware, async (req, res) => {
  try {
    const { name, bio, mood, questionnaire_data } = req.body;
    console.log('📝 Atualizando perfil do usuário:', req.user.id);
    console.log('📊 Dados do questionário:', questionnaire_data);
    
    await pool.query(
      'UPDATE users SET name = ?, bio = ?, mood = ?, questionnaire_data = ? WHERE id = ?', 
      [
        name || '', 
        bio || '', 
        mood || 5, 
        JSON.stringify(questionnaire_data || {}), 
        req.user.id
      ]
    );
    
    console.log('✅ Perfil atualizado');
    res.json({ ok: true });
  } catch (e) {
    console.error('❌ Erro ao atualizar perfil:', e);
    res.status(500).json({ error: 'Erro ao atualizar perfil' });
  }
});

// Atualizar humor
router.put('/me/mood', authMiddleware, async (req, res) => {
  try {
    const { mood } = req.body;
    console.log('🎭 Atualizando humor:', req.user.id, '->', mood);
    
    if (mood === undefined || mood < 1 || mood > 10) {
      return res.status(400).json({ error: 'Humor deve ser entre 1 e 10' });
    }
    
    await pool.query('UPDATE users SET mood = ? WHERE id = ?', [mood, req.user.id]);
    console.log('✅ Humor atualizado');
    res.json({ ok: true });
  } catch (e) {
    console.error('❌ Erro ao atualizar humor:', e);
    res.status(500).json({ error: 'Erro ao atualizar humor' });
  }
});

// Salvar questionário
router.put('/me/questionnaire', authMiddleware, async (req, res) => {
  try {
    const { questionnaire_data } = req.body;
    console.log('📋 Salvando questionário do usuário:', req.user.id);
    console.log('📊 Dados:', questionnaire_data);
    
    await pool.query(
      'UPDATE users SET questionnaire_data = ? WHERE id = ?', 
      [JSON.stringify(questionnaire_data || {}), req.user.id]
    );
    
    console.log('✅ Questionário salvo');
    res.json({ ok: true });
  } catch (e) {
    console.error('❌ Erro ao salvar questionário:', e);
    res.status(500).json({ error: 'Erro ao salvar questionário' });
  }
});

// Listar posts
router.get('/posts', async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT p.id, p.content, p.created_at, p.user_id, u.name AS author_name 
       FROM posts p 
       JOIN users u ON u.id = p.user_id
       WHERE p.deleted = FALSE
       ORDER BY p.created_at DESC 
       LIMIT 100`
    );
    res.json(rows);
  } catch (e) {
    console.error('❌ Erro ao listar posts:', e);
    res.status(500).json({ error: 'Erro ao listar posts' });
  }
});

// Criar post
router.post('/posts', authMiddleware, async (req, res) => {
  try {
    const { content } = req.body;
    console.log('📝 Criando post para usuário:', req.user.id);
    
    if (!content || !content.trim()) {
      return res.status(400).json({ error: 'Conteúdo vazio' });
    }
    
    const [result] = await pool.query(
      'INSERT INTO posts (user_id, content) VALUES (?, ?)', 
      [req.user.id, content.trim()]
    );
    
    const post = {
      id: result.insertId, 
      content, 
      author_name: req.user.name,
      user_id: req.user.id 
    };
    
    console.log('✅ Post criado:', post.id);
    res.json(post);
  } catch (e) {
    console.error('❌ Erro ao criar post:', e);
    res.status(500).json({ error: 'Erro ao criar post' });
  }
});

// Deletar post
router.delete('/posts/:id', authMiddleware, async (req, res) => {
  try {
    const postId = req.params.id;
    console.log('🗑️ Tentando deletar post:', postId, 'Usuário:', req.user.id);
    
    const [postRows] = await pool.query(
      'SELECT user_id, deleted FROM posts WHERE id = ?', 
      [postId]
    );
    
    if (!postRows.length) {
      console.log('❌ Post não encontrado');
      return res.status(404).json({ error: 'Post não encontrado' });
    }

    const postUserId = postRows[0].user_id;
    
    if (req.user.id !== postUserId && req.user.role !== 'admin') {
      console.log('❌ Sem permissão para deletar');
      return res.status(403).json({ error: 'Sem permissão para deletar este post' });
    }

    await pool.query('UPDATE posts SET deleted = TRUE WHERE id = ?', [postId]);
    console.log('✅ Post deletado com sucesso');
    
    res.json({ ok: true, message: 'Post deletado com sucesso' });
  } catch (e) {
    console.error('❌ Erro ao deletar post:', e);
    res.status(500).json({ error: 'Erro ao deletar post' });
  }
});

// Excluir conta
router.delete('/me', authMiddleware, async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('🗑️ Tentando excluir conta do usuário:', userId);

    await pool.query('UPDATE posts SET deleted = TRUE WHERE user_id = ?', [userId]);
    console.log('📝 Posts marcados como deletados');
    
    const [result] = await pool.query('DELETE FROM users WHERE id = ?', [userId]);
    
    if (result.affectedRows === 0) {
      console.log('❌ Usuário não encontrado');
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    
    console.log('✅ Conta excluída com sucesso');
    res.json({ 
      ok: true, 
      message: 'Conta excluída com sucesso. Todos os seus posts foram removidos.' 
    });
  } catch (e) {
    console.error('❌ Erro ao excluir conta:', e);
    res.status(500).json({ error: 'Erro ao excluir conta' });
  }
});

export default router;