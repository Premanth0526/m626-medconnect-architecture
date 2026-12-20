const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { createClient } = require('redis');
const amqp = require('amqplib');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const redis = createClient({ url: process.env.REDIS_URL });
redis.on('error', (err) => console.error('Redis error:', err.message));

let rabbitChannel;
async function connectRabbit() {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL);
    rabbitChannel = await connection.createChannel();
    await rabbitChannel.assertQueue('medconnect.notifications', { durable: true });
    console.log('RabbitMQ connected');
  } catch (error) {
    console.warn('RabbitMQ not ready; event publishing will be skipped:', error.message);
  }
}

async function publishEvent(event) {
  if (!rabbitChannel) return;
  rabbitChannel.sendToQueue(
    'medconnect.notifications',
    Buffer.from(JSON.stringify(event)),
    { persistent: true, contentType: 'application/json' }
  );
}

// Demo-only tenant context. Production must derive identity and tenant from
// a verified OAuth/OIDC token, never from arbitrary client-supplied headers.
app.use('/api', (req, res, next) => {
  req.clinicId = req.header('x-clinic-id') || 'clinic-demo';
  req.userRole = req.header('x-user-role') || 'patient';
  next();
});

app.get('/health', async (_req, res) => {
  res.json({ status: 'ok', service: 'medconnect-api' });
});

app.get('/api/appointments', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, patient_name AS "patientName", clinician_name AS "clinicianName",
              scheduled_at AS "scheduledAt", appointment_type AS type, status
       FROM appointments WHERE clinic_id = $1 ORDER BY scheduled_at`,
      [req.clinicId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load appointments' });
  }
});

app.post('/api/appointments', async (req, res) => {
  const { patientName, clinicianName, scheduledAt, type = 'VIDEO' } = req.body;
  if (!patientName || !clinicianName || !scheduledAt || !['VIDEO', 'IN_PERSON'].includes(type)) {
    return res.status(400).json({ error: 'patientName, clinicianName, scheduledAt and valid type are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO appointments (clinic_id, patient_name, clinician_name, scheduled_at, appointment_type)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, patient_name AS "patientName", clinician_name AS "clinicianName",
                 scheduled_at AS "scheduledAt", appointment_type AS type, status`,
      [req.clinicId, patientName, clinicianName, scheduledAt, type]
    );
    await redis.del(`availability:${req.clinicId}`);
    await publishEvent({ type: 'APPOINTMENT_CREATED', appointment: result.rows[0] });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not create appointment' });
  }
});

app.post('/api/consultations/:appointmentId/start', async (req, res) => {
  if (req.userRole !== 'clinician') return res.status(403).json({ error: 'Clinician role required' });
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const appointment = await client.query(
      `UPDATE appointments SET status='IN_PROGRESS'
       WHERE id=$1 AND clinic_id=$2 AND status='CONFIRMED'
       RETURNING id`,
      [req.params.appointmentId, req.clinicId]
    );
    if (!appointment.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Confirmed appointment not found' });
    }
    const consultation = await client.query(
      `INSERT INTO consultations (clinic_id, appointment_id)
       VALUES ($1, $2) RETURNING id, appointment_id AS "appointmentId", started_at AS "startedAt"`,
      [req.clinicId, req.params.appointmentId]
    );
    await client.query('COMMIT');
    // A real WebRTC deployment would create a short-lived room token here.
    res.status(201).json({
      ...consultation.rows[0],
      videoRoom: 'demo-room-' + req.params.appointmentId,
      tokenNote: 'Demo placeholder only. No secure WebRTC token is generated.'
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ error: 'Could not start consultation' });
  } finally {
    client.release();
  }
});

app.post('/api/consultations/:appointmentId/complete', async (req, res) => {
  if (req.userRole !== 'clinician') return res.status(403).json({ error: 'Clinician role required' });
  const { notes = '' } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const updated = await client.query(
      `UPDATE consultations SET notes=$1, completed_at=NOW()
       WHERE appointment_id=$2 AND clinic_id=$3 AND completed_at IS NULL
       RETURNING id`,
      [notes, req.params.appointmentId, req.clinicId]
    );
    if (!updated.rowCount) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Active consultation not found' });
    }
    await client.query(
      `UPDATE appointments SET status='COMPLETED' WHERE id=$1 AND clinic_id=$2`,
      [req.params.appointmentId, req.clinicId]
    );
    await client.query('COMMIT');
    await publishEvent({ type: 'CONSULTATION_COMPLETED', appointmentId: Number(req.params.appointmentId) });
    res.json({ status: 'COMPLETED' });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(error);
    res.status(500).json({ error: 'Could not complete consultation' });
  } finally {
    client.release();
  }
});

app.get('/api/prescriptions', async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT id, appointment_id AS "appointmentId", patient_name AS "patientName",
              medication, instructions, created_at AS "createdAt"
       FROM prescriptions WHERE clinic_id=$1 ORDER BY created_at DESC`,
      [req.clinicId]
    );
    res.json(result.rows);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not load prescriptions' });
  }
});

app.post('/api/prescriptions', async (req, res) => {
  if (req.userRole !== 'clinician') return res.status(403).json({ error: 'Clinician role required' });
  const { appointmentId, patientName, medication, instructions } = req.body;
  if (!appointmentId || !patientName || !medication || !instructions) {
    return res.status(400).json({ error: 'appointmentId, patientName, medication and instructions are required' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO prescriptions (clinic_id, appointment_id, patient_name, medication, instructions)
       SELECT $1, a.id, $3, $4, $5 FROM appointments a
       WHERE a.id=$2 AND a.clinic_id=$1
       RETURNING id, appointment_id AS "appointmentId", patient_name AS "patientName",
                 medication, instructions, created_at AS "createdAt"`,
      [req.clinicId, appointmentId, patientName, medication, instructions]
    );
    if (!result.rowCount) return res.status(404).json({ error: 'Appointment not found for this clinic' });
    await publishEvent({ type: 'PRESCRIPTION_CREATED', prescriptionId: result.rows[0].id });
    res.status(201).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Could not create prescription' });
  }
});

const port = process.env.PORT || 3000;
async function start() {
  await redis.connect();
  await connectRabbit();
  app.listen(port, () => console.log(`MedConnect API listening on ${port}`));
}
start().catch((err) => {
  console.error('Startup failed:', err);
  process.exit(1);
});
