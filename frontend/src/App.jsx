import React, { useEffect, useState } from 'react';

const API = 'http://localhost:3000';
const headers = {
  'Content-Type': 'application/json',
  'x-clinic-id': 'clinic-demo',
  'x-user-role': 'clinician'
};

export default function App() {
  const [appointments, setAppointments] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [message, setMessage] = useState('');
  const [form, setForm] = useState({
    patientName: '', clinicianName: 'Dr. Taylor',
    scheduledAt: '', type: 'VIDEO'
  });

  async function loadData() {
    try {
      const [a, p] = await Promise.all([
        fetch(`${API}/api/appointments`, { headers }),
        fetch(`${API}/api/prescriptions`, { headers })
      ]);
      if (!a.ok || !p.ok) throw new Error('API request failed');
      setAppointments(await a.json());
      setPrescriptions(await p.json());
    } catch {
      setMessage('Cannot reach the API. Start the project with docker compose up --build.');
    }
  }

  useEffect(() => { loadData(); }, []);

  async function createAppointment(event) {
    event.preventDefault();
    setMessage('');
    try {
      const response = await fetch(`${API}/api/appointments`, {
        method: 'POST', headers, body: JSON.stringify({
          ...form, scheduledAt: new Date(form.scheduledAt).toISOString()
        })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not create appointment');
      setForm({ ...form, patientName: '', scheduledAt: '' });
      setMessage('Appointment created.');
      loadData();
    } catch (error) { setMessage(error.message); }
  }

  async function startConsultation(id) {
    const response = await fetch(`${API}/api/consultations/${id}/start`, {
      method: 'POST', headers
    });
    const data = await response.json();
    setMessage(response.ok
      ? `Consultation started. Demo room: ${data.videoRoom}. This is not a live video call.`
      : data.error);
    loadData();
  }

  async function addPrescription(appointment) {
    const medication = window.prompt('Medication name (demo only):');
    if (!medication) return;
    const instructions = window.prompt('Instructions:');
    if (!instructions) return;
    const response = await fetch(`${API}/api/prescriptions`, {
      method: 'POST', headers,
      body: JSON.stringify({
        appointmentId: appointment.id,
        patientName: appointment.patientName,
        medication, instructions
      })
    });
    const data = await response.json();
    setMessage(response.ok ? 'Demo prescription record saved.' : data.error);
    loadData();
  }

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand-mark">M</div>
        <div><h1>MedConnect</h1><p>Outpatient care, connected</p></div>
        <span className="role">CLINIC WORKSPACE</span>
      </header>

      <section className="welcome">
        <div><p className="eyebrow">CLINIC OVERVIEW</p><h2>Good day, Dr. Taylor</h2>
          <p>Manage appointments and keep patient follow-up in one place.</p></div>
        <div className="status"><span></span> Demo environment</div>
      </section>

      {message && <div className="notice">{message}</div>}

      <section className="stats">
        <article><span>Appointments</span><strong>{appointments.length}</strong></article>
        <article><span>Prescriptions</span><strong>{prescriptions.length}</strong></article>
        <article><span>Architecture</span><strong>Microservices</strong></article>
      </section>

      <section className="grid">
        <article className="card">
          <div className="card-heading"><div><p className="eyebrow">SCHEDULING</p><h3>New appointment</h3></div></div>
          <form onSubmit={createAppointment}>
            <label>Patient name<input required value={form.patientName}
              onChange={e => setForm({...form, patientName:e.target.value})} placeholder="e.g. Alex Morgan" /></label>
            <label>Clinician<input required value={form.clinicianName}
              onChange={e => setForm({...form, clinicianName:e.target.value})} /></label>
            <label>Date and time<input required type="datetime-local" value={form.scheduledAt}
              onChange={e => setForm({...form, scheduledAt:e.target.value})} /></label>
            <label>Appointment type<select value={form.type}
              onChange={e => setForm({...form, type:e.target.value})}>
              <option value="VIDEO">Video consultation</option><option value="IN_PERSON">In person</option>
            </select></label>
            <button type="submit">Create appointment</button>
          </form>
        </article>

        <article className="card appointments">
          <div className="card-heading"><div><p className="eyebrow">PATIENT FLOW</p><h3>Appointments</h3></div>
            <button className="secondary" onClick={loadData}>Refresh</button></div>
          {appointments.length === 0 ? <p className="muted">No appointments yet.</p> :
            <div className="table-wrap"><table><thead><tr><th>Patient</th><th>Schedule</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>{appointments.map(a => <tr key={a.id}>
                <td><strong>{a.patientName}</strong><small>{a.clinicianName}</small></td>
                <td>{new Date(a.scheduledAt).toLocaleString()}</td>
                <td>{a.type}</td><td><span className="pill">{a.status}</span></td>
                <td><div className="actions">
                  {a.status === 'CONFIRMED' && <button className="small" onClick={() => startConsultation(a.id)}>Start</button>}
                  <button className="small secondary" onClick={() => addPrescription(a)}>Prescription</button>
                </div></td>
              </tr>)}</tbody></table></div>}
        </article>
      </section>

      <section className="card prescription-card">
        <p className="eyebrow">FOLLOW-UP CARE</p><h3>Recent prescription records</h3>
        {prescriptions.length === 0 ? <p className="muted">No prescription records yet.</p> :
          prescriptions.map(p => <div className="prescription" key={p.id}>
            <div><strong>{p.patientName}</strong><p>{p.medication} · {p.instructions}</p></div>
            <span>{new Date(p.createdAt).toLocaleDateString()}</span>
          </div>)}
      </section>
      <footer>MedConnect academic architecture prototype · Do not enter real patient data.</footer>
    </main>
  );
}
