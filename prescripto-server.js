/**
 * Prescripto – Single File Backend
 * 
 * SETUP (one time):
 *   npm install express cors mongoose bcryptjs jsonwebtoken
 * 
 * RUN:
 *   node prescripto-server.js
 */

const express    = require('express');
const cors       = require('cors');
const mongoose   = require('mongoose');
const bcrypt     = require('bcryptjs');
const jwt        = require('jsonwebtoken');

const app  = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'prescripto_secret_key';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/prescripto';

app.use(cors({ origin: "*" }));
app.use(express.json());

// ─── Connect MongoDB ───────────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected'))
  .catch(err => console.error('❌ MongoDB error:', err));

// ─── MODELS ───────────────────────────────────────────────────

const PatientSchema = new mongoose.Schema({
  name: String, email: { type: String, unique: true },
  password: { type: String, select: false },
  phone: String, gender: String, dob: String, address: String
}, { timestamps: true });
PatientSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});
const Patient = mongoose.model('Patient', PatientSchema);

const DoctorSchema = new mongoose.Schema({
  name: String, email: { type: String, unique: true },
  password: { type: String, select: false },
  specialization: String, experience: String, fee: String,
  phone: String, about: String, address: String,
  initials: String, color: String, isAvailable: { type: Boolean, default: true }
}, { timestamps: true });
DoctorSchema.pre('save', async function() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 12);
});
const Doctor = mongoose.model('Doctor', DoctorSchema);

const AppointmentSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  doctor:  { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  patName: String, patPhone: String, patEmail: String,
  docName: String, docSpec: String,
  date: String, time: String, reason: String,
  status: { type: String, default: 'pending', enum: ['pending','confirmed','completed','cancelled'] },
  notes: { type: String, default: '' },
  prescription: { type: String, default: '' }
}, { timestamps: true });
const Appointment = mongoose.model('Appointment', AppointmentSchema);

// ─── HELPERS ──────────────────────────────────────────────────

const signToken = (id, role) => jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });

const protect = (role) => async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return res.status(401).json({ success: false, message: 'Not authorised.' });
  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    if (role && decoded.role !== role) return res.status(403).json({ success: false, message: 'Access denied.' });
    req.user = decoded; next();
  } catch { res.status(401).json({ success: false, message: 'Token invalid or expired.' }); }
};

// ─── PATIENT ROUTES ───────────────────────────────────────────

// Register
app.post('/api/patients/signup', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password) return res.status(400).json({ success: false, message: 'All fields required.' });
    if (password.length < 6) return res.status(400).json({ success: false, message: 'Password must be at least 6 characters.' });
    const exists = await Patient.findOne({ email });
    if (exists) return res.status(409).json({ success: false, message: 'Email already registered. Please login.' });
    const patient = await Patient.create({ name, email, phone, password });
    const token = signToken(patient._id, 'patient');
    res.status(201).json({ success: true, message: `Welcome, ${name.split(' ')[0]}!`, token, user: { id: patient._id, name, email, role: 'patient' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Login
app.post('/api/patients/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const patient = await Patient.findOne({ email }).select('+password');
    if (!patient || !(await bcrypt.compare(password, patient.password)))
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    const token = signToken(patient._id, 'patient');
    res.json({ success: true, message: `Welcome back, ${patient.name.split(' ')[0]}!`, token, user: { id: patient._id, name: patient.name, email, role: 'patient' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Get / Update profile
app.get('/api/patients/me', protect('patient'), async (req, res) => {
  const p = await Patient.findById(req.user.id);
  res.json({ success: true, patient: p });
});
app.put('/api/patients/me', protect('patient'), async (req, res) => {
  try {
    const p = await Patient.findByIdAndUpdate(req.user.id, req.body, { new: true });
    res.json({ success: true, message: 'Profile updated.', patient: p });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── DOCTOR ROUTES ────────────────────────────────────────────

// Login
app.post('/api/doctors/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const doctor = await Doctor.findOne({ email }).select('+password');
    if (!doctor || !(await bcrypt.compare(password, doctor.password)))
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    const token = signToken(doctor._id, 'doctor');
    res.json({ success: true, message: `Welcome, Dr. ${doctor.name.split(' ').pop()}!`, token,
      user: { id: doctor._id, name: doctor.name, email, specialization: doctor.specialization, initials: doctor.initials, color: doctor.color, role: 'doctor' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// List all doctors (public)
app.get('/api/doctors', async (req, res) => {
  try {
    const filter = { isAvailable: true };
    if (req.query.spec) filter.specialization = req.query.spec;
    if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };
    const doctors = await Doctor.find(filter);
    res.json({ success: true, count: doctors.length, doctors });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Single doctor (public)
app.get('/api/doctors/:id', async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    res.json({ success: true, doctor });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Doctor profile update
app.put('/api/doctors/me/profile', protect('doctor'), async (req, res) => {
  try {
    const d = await Doctor.findByIdAndUpdate(req.user.id, req.body, { new: true });
    res.json({ success: true, message: 'Profile saved.', doctor: d });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── APPOINTMENT ROUTES ───────────────────────────────────────

// Check booked slots (public)
app.get('/api/appointments/slots', async (req, res) => {
  try {
    const { doctorId, date } = req.query;
    if (!doctorId || !date) return res.status(400).json({ success: false, message: 'doctorId and date required.' });
    const booked = await Appointment.find({ doctor: doctorId, date, status: { $ne: 'cancelled' } }).select('time');
    res.json({ success: true, bookedSlots: booked.map(a => a.time) });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Book appointment (patient)
app.post('/api/appointments', protect('patient'), async (req, res) => {
  try {
    const { doctorId, date, time, reason, patPhone, patEmail, patName } = req.body;
    if (!doctorId || !date || !time || !reason || !patPhone)
      return res.status(400).json({ success: false, message: 'All fields required.' });
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) return res.status(404).json({ success: false, message: 'Doctor not found.' });
    const conflict = await Appointment.findOne({ doctor: doctorId, date, time, status: { $ne: 'cancelled' } });
    if (conflict) return res.status(409).json({ success: false, message: 'Slot already booked. Please choose another.' });
    const appt = await Appointment.create({
      patient: req.user.id, doctor: doctorId,
      patName: patName || '', patPhone, patEmail: patEmail || '',
      docName: doctor.name, docSpec: doctor.specialization,
      date, time, reason
    });
    res.status(201).json({ success: true, message: `Appointment booked with ${doctor.name} on ${date} at ${time}!`, appointment: appt });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Patient: own appointments
app.get('/api/appointments/my', protect('patient'), async (req, res) => {
  try {
    const filter = { patient: req.user.id };
    if (req.query.status) filter.status = req.query.status;
    const appts = await Appointment.find(filter).populate('doctor', 'name specialization color initials fee').sort({ date: -1 });
    res.json({ success: true, count: appts.length, appointments: appts });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Patient: cancel appointment
app.patch('/api/appointments/my/:id/cancel', protect('patient'), async (req, res) => {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, patient: req.user.id });
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    if (!['pending', 'confirmed'].includes(appt.status))
      return res.status(400).json({ success: false, message: `Cannot cancel a ${appt.status} appointment.` });
    appt.status = 'cancelled';
    await appt.save();
    res.json({ success: true, message: 'Appointment cancelled.', appointment: appt });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Doctor: all their appointments
app.get('/api/appointments/doctor', protect('doctor'), async (req, res) => {
  try {
    const filter = { doctor: req.user.id };
    if (req.query.date) filter.date = req.query.date;
    if (req.query.status) filter.status = req.query.status;
    const appts = await Appointment.find(filter).populate('patient', 'name email phone').sort({ date: 1 });
    res.json({ success: true, count: appts.length, appointments: appts });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Doctor: dashboard stats
app.get('/api/appointments/doctor/stats', protect('doctor'), async (req, res) => {
  try {
    const docId = req.user.id;
    const today = new Date().toISOString().split('T')[0];
    const [total, todayCount, pending, confirmed, completed, cancelled, uniquePatients] = await Promise.all([
      Appointment.countDocuments({ doctor: docId }),
      Appointment.countDocuments({ doctor: docId, date: today }),
      Appointment.countDocuments({ doctor: docId, status: 'pending' }),
      Appointment.countDocuments({ doctor: docId, status: 'confirmed' }),
      Appointment.countDocuments({ doctor: docId, status: 'completed' }),
      Appointment.countDocuments({ doctor: docId, status: 'cancelled' }),
      Appointment.distinct('patient', { doctor: docId })
    ]);
    res.json({ success: true, stats: { total, today: todayCount, pending, confirmed, completed, cancelled, uniquePatients: uniquePatients.length } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Doctor: update appointment status
app.patch('/api/appointments/doctor/:id/status', protect('doctor'), async (req, res) => {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, doctor: req.user.id });
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    appt.status = req.body.status;
    await appt.save();
    res.json({ success: true, message: `Marked as ${req.body.status}.`, appointment: appt });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Doctor: save notes & prescription
app.put('/api/appointments/doctor/:id/notes', protect('doctor'), async (req, res) => {
  try {
    const appt = await Appointment.findOne({ _id: req.params.id, doctor: req.user.id });
    if (!appt) return res.status(404).json({ success: false, message: 'Appointment not found.' });
    appt.notes = req.body.notes ?? appt.notes;
    appt.prescription = req.body.prescription ?? appt.prescription;
    await appt.save();
    res.json({ success: true, message: 'Notes & prescription saved.', appointment: appt });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// ─── CONTACT ──────────────────────────────────────────────────
app.post('/api/contact', (req, res) => {
  const { name, email, message } = req.body;
  if (!name || !email || !message) return res.status(400).json({ success: false, message: 'All fields required.' });
  console.log('📬 Contact message from:', name, email);
  res.json({ success: true, message: "Message received! We'll get back to you soon." });
});

// ─── HEALTH CHECK ─────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ success: true, message: '🚀 Prescripto API running!' }));

// ─── START ────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log(`📋 Health: http://localhost:${PORT}/api/health`);
  console.log(`\n⚡ Install deps if not done: npm install express cors mongoose bcryptjs jsonwebtoken\n`);
});
