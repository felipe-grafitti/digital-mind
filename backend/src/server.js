import express from 'express';
import cors from 'cors';
import bodyParser from 'body-parser';
import router from './routes.js';

const app = express();

app.use(cors({ origin: '*', credentials: false }));

app.use(bodyParser.json());

app.get('/', (_req, res) => res.json({ ok: true, service: 'digital-mind-api' }));
app.use('/api', router);

const PORT = 4000;
app.listen(PORT, () => console.log(`API rodando na porta ${PORT}`));
