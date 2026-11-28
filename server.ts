import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ocrAvailable: Boolean(getGeminiClient()) });
  });

  app.post('/api/ocr-ktp', async (req, res) => {
    try {
      const { imageBase64, mimeType } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 32 || imageBase64.length > 10_000_000) {
        return res.status(400).json({
          success: false,
          message: 'Dokumen/gambar KTP tidak valid atau ukurannya melebihi batas (maksimal 7 MB).',
        });
      }

      if (typeof mimeType !== 'string' || !ALLOWED_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({
          success: false,
          message: 'Format file harus JPG, PNG, WebP, atau PDF.',
        });
      }

      const cleanBase64 = imageBase64
        .replace(/^data:(?:image\/[a-zA-Z+]+|application\/pdf);base64,/, '')
        .trim();
      if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
        return res.status(400).json({
          success: false,
          message: 'Encoding dokumen base64 tidak valid.',
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          success: false,
          code: 'OCR_KEY_MISSING',
          message:
            'Layanan OCR AI server belum memiliki GEMINI_API_KEY aktif. Gunakan mode OCR Lokal (Tesseract.js) atau lengkapi data secara manual.',
        });
      }

      const ocrRequestContents = {
        parts: [
          {
            inlineData: {
              mimeType,
              data: cleanBase64,
            },
          },
          {
            text:
              'Baca teks pada dokumen/gambar KTP Indonesia (e-KTP) ini dengan sangat teliti. ' +
              'Jika dokumen bukan KTP atau terlalu buram/gelap sehingga NIK dan nama tidak terbaca, set isReadableKtp=false dan jelaskan alasannya pada errorMessage. ' +
              'Jangan pernah mengarang atau menebak data yang tidak terlihat jelas. ' +
              'Format birthDate wajib YYYY-MM-DD (misal 1995-08-17 jika tertulis 17-08-1995). ' +
              'Untuk gender, isi "Laki-laki" jika LAKI-LAKI atau "Perempuan" jika PEREMPUAN. ' +
              'Bersihkan NIK menjadi tepat 16 digit angka saja bila terbaca.',
          },
        ],
      };

      const ocrSchema = {
        type: Type.OBJECT,
        properties: {
          isReadableKtp: { type: Type.BOOLEAN },
          errorMessage: { type: Type.STRING },
          nik: { type: Type.STRING },
          fullName: { type: Type.STRING },
          birthPlace: { type: Type.STRING },
          birthDate: { type: Type.STRING },
          gender: { type: Type.STRING },
          address: { type: Type.STRING },
          rtRw: { type: Type.STRING },
          kelurahan: { type: Type.STRING },
          kecamatan: { type: Type.STRING },
          city: { type: Type.STRING },
          province: { type: Type.STRING },
        },
        required: [
          'isReadableKtp',
          'errorMessage',
          'nik',
          'fullName',
          'birthPlace',
          'birthDate',
          'gender',
          'address',
          'rtRw',
          'kelurahan',
          'kecamatan',
          'city',
          'province',
        ],
      };

      const runModelOcr = async (model: string, useThinking: boolean) =>
        ai.models.generateContent({
          model,
          contents: ocrRequestContents,
          config: {
            ...(useThinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
            systemInstruction:
              'Anda adalah mesin OCR dokumen kependudukan Indonesia (e-KTP) yang akurat, cepat, dan jujur. Hanya ekstrak karakter yang benar-benar terbaca pada dokumen.',
            responseMimeType: 'application/json',
            responseSchema: ocrSchema,
          },
        });

      let response;
      try {
        response = await runModelOcr('gemini-4-hydrogen', true);
      } catch (primaryErr) {
        const primaryMsg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const isTransient = /503|429|UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(primaryMsg);
        if (!isTransient) throw primaryErr;
        response = await runModelOcr('gemini-3.1-flash-lite', false);
      }

      const rawText = (response.text ?? '').trim();
      if (!rawText) {
        return res.status(422).json({
          success: false,
          message: 'Mesin OCR tidak mengembalikan hasil pembacaan. Silakan ulangi dengan foto/dokumen yang lebih jelas.',
        });
      }

      const parsed = JSON.parse(rawText);
      if (!parsed.isReadableKtp) {
        return res.status(422).json({
          success: false,
          message:
            parsed.errorMessage ||
            'Dokumen KTP tidak dapat dibaca dengan jelas. Pastikan posisi KTP rata, fokus, dan tidak terpantul cahaya.',
        });
      }

      const nikDigits = String(parsed.nik ?? '').replace(/\D/g, '');
      return res.json({
        success: true,
        data: {
          nik: nikDigits,
          fullName: String(parsed.fullName ?? '').trim(),
          birthPlace: String(parsed.birthPlace ?? '').trim(),
          birthDate: String(parsed.birthDate ?? '').trim(),
          gender:
            parsed.gender === 'Laki-laki' || parsed.gender === 'Perempuan'
              ? parsed.gender
              : '',
          address: String(parsed.address ?? '').trim(),
          rtRw: String(parsed.rtRw ?? '').trim(),
          kelurahan: String(parsed.kelurahan ?? '').trim(),
          kecamatan: String(parsed.kecamatan ?? '').trim(),
          city: String(parsed.city ?? '').trim(),
          province: String(parsed.province ?? '').trim(),
        },
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Terjadi kesalahan saat memproses OCR KTP.';
      const isTransient = /503|429|UNAVAILABLE|high demand|RESOURCE_EXHAUSTED/i.test(msg);
      return res.status(isTransient ? 503 : 500).json({
        success: false,
        message: isTransient
          ? 'Server AI OCR sedang sibuk. Sistem akan menggunakan OCR Lokal untuk foto atau silakan coba sesaat lagi.'
          : `Gagal membaca KTP: ${msg}`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SUNS GYM server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
