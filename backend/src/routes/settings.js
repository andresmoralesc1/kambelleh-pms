import express from 'express';
import prisma from '../config/database.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

const NUMERIC_KEYS = new Set(['payment_advance_percentage']);

function parseSettingValue(key, raw) {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  if (NUMERIC_KEYS.has(key) && raw !== '' && !Number.isNaN(Number(raw))) {
    return Number(raw);
  }
  return raw;
}

function serializeSettingValue(val) {
  if (val === null || val === undefined) return '';
  return String(val);
}

function formatSettings(rows) {
  const result = {};
  for (const s of rows) {
    result[s.key] = parseSettingValue(s.key, s.value);
  }
  return result;
}

// GET /api/settings - Devuelve todos los settings como objeto { key: value }
router.get('/', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const settings = await prisma.setting.findMany();
    res.json(formatSettings(settings));
  } catch (err) {
    next(err);
  }
});

// GET /api/settings/:key - Devuelve un setting específico
router.get('/:key', authenticate, authorize('ADMIN', 'MANAGER', 'RECEPCIONIST'), async (req, res, next) => {
  try {
    const setting = await prisma.setting.findUnique({
      where: { key: req.params.key },
    });
    if (!setting) {
      return res.status(404).json({ error: 'Setting no encontrado' });
    }
    res.json({ [setting.key]: parseSettingValue(setting.key, setting.value) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/settings - Actualiza uno o más settings { key: value }
router.put('/', authenticate, authorize('ADMIN'), async (req, res, next) => {
  try {
    const updates = req.body;

    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      return res.status(400).json({ error: 'Body inválido' });
    }

    const keys = Object.keys(updates);
    if (keys.length === 0) {
      return res.status(400).json({ error: 'No se proporcionaron settings para actualizar' });
    }

    await prisma.$transaction(
      keys.map((key) => {
        const value = serializeSettingValue(updates[key]);
        return prisma.setting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        });
      })
    );

    const allSettings = await prisma.setting.findMany();
    res.json(formatSettings(allSettings));
  } catch (err) {
    next(err);
  }
});

export default router;
