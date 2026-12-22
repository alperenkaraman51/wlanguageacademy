import { Hono } from 'hono';
import { AppContext } from '../types';
import { base64ToUint8, randomId } from '../utils/crypto';
import { ContractSnapshot, generateContractPdf } from '../utils/pdf';
import { requireAdmin, requireAuth, writeAuditLog } from '../utils/security';
import { readDocumentBinary, saveDocumentBinary } from '../utils/storage';

export const contractRoutes = new Hono<AppContext>();

// Güvenli Belge İndirme (Hem ADMIN hem de yalnızca kendi çocuğunun görünür belgesi için PARENT erişebilir)
contractRoutes.get('/documents/:docId/download', requireAuth, async (c) => {
  const docId = c.req.param('docId');
  const user = c.get('user');

  const doc = await c.env.DB.prepare('SELECT * FROM student_documents WHERE id = ? LIMIT 1')
    .bind(docId)
    .first<Record<string, unknown>>();
  if (!doc) return c.json({ ok: false, error: 'Belge bulunamadı.' }, 404);

  if (user.role === 'PARENT') {
    const parentId = c.get('parentId');
    if (!parentId || !doc.is_parent_visible) {
      return c.json({ ok: false, error: 'Bu belgeye erişim yetkiniz bulunmuyor.' }, 403);
    }
    const rel = await c.env.DB.prepare(
      'SELECT id FROM parent_student_relationships WHERE parent_id = ? AND student_id = ? LIMIT 1'
    )
      .bind(parentId, doc.student_id)
      .first();
    if (!rel) return c.json({ ok: false, error: 'Bu belgeye erişim yetkiniz bulunmuyor.' }, 403);
  }

  const bytes = await readDocumentBinary(c.env, doc.storage_backend as 'R2' | 'D1', String(doc.storage_key));
  if (!bytes) return c.json({ ok: false, error: 'Belge dosyası depolama alanında bulunamadı.' }, 404);

  const safeFilename = String(doc.filename || 'belge.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
  return new Response(bytes.slice().buffer as ArrayBuffer, {
    headers: {
      'Content-Type': String(doc.mime_type || 'application/pdf'),
      'Content-Disposition': `inline; filename="${safeFilename}"`,
      'X-Content-Type-Options': 'nosniff'
    }
  });
});

// Bundan sonraki sözleşme/belge yönetim uç noktaları yalnızca ADMIN içindir
contractRoutes.get('/versions', requireAuth, requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare('SELECT * FROM contract_versions ORDER BY created_at DESC').all();
  return c.json({ ok: true, versions: results });
});

contractRoutes.post('/versions', requireAuth, requireAdmin, async (c) => {
  const body = await c.req.json().catch(() => ({}));
  if (!body.version_code?.trim() || !body.title?.trim() || !Array.isArray(body.clauses)) {
    return c.json({ ok: false, error: 'Sürüm kodu, başlık ve sözleşme maddeleri zorunludur.' }, 400);
  }
  const id = randomId('cv');
  await c.env.DB.prepare(
    `INSERT INTO contract_versions (id, version_code, title, clauses_json, is_active) VALUES (?, ?, ?, ?, 1)`
  )
    .bind(id, body.version_code.trim(), body.title.trim(), JSON.stringify(body.clauses))
    .run();
  return c.json({ ok: true, id });
});

// Öğrenci için PDF Sözleşme Üretme ve Kaydetme
contractRoutes.post('/generate', requireAuth, requireAdmin, async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  if (!body.student_id) return c.json({ ok: false, error: 'Öğrenci seçimi zorunludur.' }, 400);

  const student = await c.env.DB.prepare(
    `SELECT s.*, pr.name AS program_name, cl.name AS class_name
     FROM students s
     LEFT JOIN programs pr ON pr.id = s.current_program_id
     LEFT JOIN classes cl ON cl.id = s.current_class_id
     WHERE s.id = ? AND s.deleted_at IS NULL LIMIT 1`
  )
    .bind(body.student_id)
    .first<Record<string, unknown>>();
  if (!student) return c.json({ ok: false, error: 'Öğrenci bulunamadı.' }, 404);

  const version = body.version_id
    ? await c.env.DB.prepare('SELECT * FROM contract_versions WHERE id = ?').bind(body.version_id).first<Record<string, unknown>>()
    : await c.env.DB.prepare('SELECT * FROM contract_versions WHERE is_active = 1 ORDER BY created_at DESC LIMIT 1').first<Record<string, unknown>>();
  if (!version) return c.json({ ok: false, error: 'Aktif sözleşme şablonu bulunamadı.' }, 400);

  const parentRow = body.parent_id
    ? await c.env.DB.prepare(
        `SELECT p.*, COALESCE(psr.relation_type, 'Veli') AS relation_type
         FROM parents p LEFT JOIN parent_student_relationships psr ON psr.parent_id = p.id AND psr.student_id = ?
         WHERE p.id = ? LIMIT 1`
      )
        .bind(body.student_id, body.parent_id)
        .first<Record<string, unknown>>()
    : await c.env.DB.prepare(
        `SELECT p.*, psr.relation_type
         FROM parent_student_relationships psr JOIN parents p ON p.id = psr.parent_id
         WHERE psr.student_id = ? AND p.deleted_at IS NULL ORDER BY psr.is_primary DESC LIMIT 1`
      )
        .bind(body.student_id)
        .first<Record<string, unknown>>();

  const planRow = body.payment_plan_id
    ? await c.env.DB.prepare('SELECT * FROM payment_plans WHERE id = ? AND student_id = ?').bind(body.payment_plan_id, body.student_id).first<Record<string, unknown>>()
    : await c.env.DB.prepare("SELECT * FROM payment_plans WHERE student_id = ? AND status != 'CANCELLED' ORDER BY created_at DESC LIMIT 1").bind(body.student_id).first<Record<string, unknown>>();

  const installmentsRes = planRow
    ? await c.env.DB.prepare('SELECT label, due_date, amount_kurus, paid_kurus FROM installments WHERE payment_plan_id = ? ORDER BY due_date ASC, installment_no ASC')
        .bind(planRow.id)
        .all<{ label: string; due_date: string; amount_kurus: number; paid_kurus: number }>()
    : { results: [] };

  const contractNo = `SOZ-${new Date().getFullYear()}-${Date.now().toString().slice(-5)}`;
  const sigMode = body.signature_mode === 'WET_SIGNATURE_COMPLETED' ? 'WET_SIGNATURE_COMPLETED' : 'WET_SIGNATURE_REQUIRED';
  const today = new Date().toISOString().slice(0, 10);

  const snapshot: ContractSnapshot = {
    contract_no: contractNo,
    version_code: String(version.version_code),
    version_title: String(version.title),
    created_date: today,
    signature_mode: sigMode,
    student: {
      student_no: String(student.student_no),
      full_name: `${student.first_name} ${student.last_name}`,
      tc_no: (student.tc_no as string | null) || null,
      birth_date: (student.birth_date as string | null) || null,
      school_name: (student.school_name as string | null) || null,
      program_name: (student.program_name as string | null) || null,
      level: (student.current_level as string | null) || null,
      class_name: (student.class_name as string | null) || null
    },
    parent: parentRow
      ? {
          full_name: String(parentRow.full_name),
          tc_no: (parentRow.tc_no as string | null) || null,
          phone: (parentRow.phone as string | null) || null,
          email: (parentRow.email as string | null) || null,
          address: (parentRow.address as string | null) || null,
          relation: (parentRow.relation_type as string | null) || 'Veli'
        }
      : null,
    plan: planRow
      ? {
          plan_no: String(planRow.plan_no),
          tuition_fee_kurus: Number(planRow.tuition_fee_kurus || 0),
          book_fee_kurus: Number(planRow.book_fee_kurus || 0),
          scholarship_rate: Number(planRow.scholarship_rate || 0),
          scholarship_amount_kurus: Number(planRow.scholarship_amount_kurus || 0),
          discount_type: (planRow.discount_type as string | null) || null,
          discount_amount_kurus: Number(planRow.discount_amount_kurus || 0),
          net_total_kurus: Number(planRow.net_total_kurus || 0),
          down_payment_kurus: Number(planRow.down_payment_kurus || 0),
          installment_count: Number(planRow.installment_count || 1)
        }
      : null,
    installments: installmentsRes.results,
    clauses: JSON.parse(String(version.clauses_json || '[]'))
  };

  const pdfBytes = await generateContractPdf(c.env, c.req.url, snapshot);
  const contractId = randomId('cnt');
  const docId = randomId('doc');
  const storageKey = `contracts/${student.id}/${contractNo}.pdf`;
  const backend = await saveDocumentBinary(c.env, storageKey, pdfBytes, 'application/pdf');

  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO contracts (
        id, contract_no, student_id, parent_id, payment_plan_id, version_id,
        snapshot_json, document_id, signature_mode, wet_signed_at, status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
    ).bind(
      contractId,
      contractNo,
      student.id,
      parentRow?.id || null,
      planRow?.id || null,
      version.id,
      JSON.stringify(snapshot),
      docId,
      sigMode,
      sigMode === 'WET_SIGNATURE_COMPLETED' ? new Date().toISOString() : null,
      actor.id
    ),
    c.env.DB.prepare(
      `INSERT INTO student_documents (
        id, student_id, contract_id, doc_type, title, filename, mime_type,
        size_bytes, storage_backend, storage_key, is_parent_visible, is_historical, uploaded_by
      ) VALUES (?, ?, ?, 'CONTRACT_PDF', ?, ?, 'application/pdf', ?, ?, ?, 1, 0, ?)`
    ).bind(
      docId,
      student.id,
      contractId,
      `Kayıt Sözleşmesi (${contractNo})`,
      `${contractNo}.pdf`,
      pdfBytes.byteLength,
      backend,
      storageKey,
      actor.id
    )
  ]);

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'GENERATE_CONTRACT_PDF',
    entityType: 'CONTRACT',
    entityId: contractId,
    studentId: String(student.id),
    summary: `PDF Kayıt Sözleşmesi (${contractNo}, Sürüm: ${version.version_code}) üretildi.`
  });

  return c.json({ ok: true, id: contractId, contract_no: contractNo, document_id: docId });
});

// Islak imza durumunu güncelleme
contractRoutes.put('/:id/wet-signature', requireAuth, requireAdmin, async (c) => {
  const id = c.req.param('id');
  const actor = c.get('user');
  await c.env.DB.prepare(
    `UPDATE contracts SET signature_mode = 'WET_SIGNATURE_COMPLETED', wet_signed_at = datetime('now') WHERE id = ?`
  )
    .bind(id)
    .run();
  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'MARK_WET_SIGNATURE',
    entityType: 'CONTRACT',
    entityId: id,
    summary: 'Sözleşmenin ıslak imzalı fiziksel nüshası teslim alındı olarak işaretlendi.'
  });
  return c.json({ ok: true });
});

// Güvenli Öğrenci Belgesi Yükleme (PDF / JPEG / PNG — maks. 3.5 MB)
contractRoutes.post('/documents', requireAuth, requireAdmin, async (c) => {
  const actor = c.get('user');
  const body = await c.req.json().catch(() => ({}));
  const allowedMimes = ['application/pdf', 'image/jpeg', 'image/png'];
  const mime = String(body.mime_type || '');
  if (!body.student_id || !body.title?.trim() || !body.file_base64 || !allowedMimes.includes(mime)) {
    return c.json({ ok: false, error: 'Öğrenci, belge başlığı ve geçerli dosya türü (PDF, JPG veya PNG) zorunludur.' }, 400);
  }
  const bytes = base64ToUint8(String(body.file_base64));
  if (bytes.byteLength > 3_500_000) {
    return c.json({ ok: false, error: 'Dosya boyutu en fazla 3.5 MB olabilir.' }, 400);
  }

  const docId = randomId('doc');
  const ext = mime === 'application/pdf' ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg';
  const storageKey = `docs/${body.student_id}/${docId}.${ext}`;
  const backend = await saveDocumentBinary(c.env, storageKey, bytes, mime);

  await c.env.DB.prepare(
    `INSERT INTO student_documents (
      id, student_id, doc_type, title, filename, mime_type, size_bytes,
      storage_backend, storage_key, is_parent_visible, is_historical, uploaded_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      docId,
      body.student_id,
      ['CONTRACT_PDF', 'IDENTITY', 'CERTIFICATE', 'RECEIPT', 'HISTORICAL', 'OTHER'].includes(body.doc_type) ? body.doc_type : 'OTHER',
      body.title.trim(),
      body.filename || `belge.${ext}`,
      mime,
      bytes.byteLength,
      backend,
      storageKey,
      body.is_parent_visible !== false ? 1 : 0,
      body.is_historical ? 1 : 0,
      actor.id
    )
    .run();

  await writeAuditLog(c.env.DB, {
    actorUserId: actor.id,
    actorRole: actor.role,
    action: 'UPLOAD_DOCUMENT',
    entityType: 'DOCUMENT',
    entityId: docId,
    studentId: body.student_id,
    summary: `Öğrenci belgesi yüklendi: ${body.title.trim()}`
  });

  return c.json({ ok: true, id: docId });
});
