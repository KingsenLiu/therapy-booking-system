import { Router } from 'express';
import { query } from '../db.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const result = await query(
      'SELECT id, name, email, phone, qualifications, specialties FROM therapists ORDER BY name'
    );
    res.json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: '获取治疗师列表失败' });
  }
});

export default router;
