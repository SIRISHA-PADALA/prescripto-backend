/**
 * Prescripto – Backend Server (Updated for v3)
 * * SETUP:
 * npm install express cors mongoose bcryptjs jsonwebtoken dotenv
 * * RUN:
 * node prescripto-server.js
 */

require('dotenv').config(); // Load environment variables
const express  = require('express');
const cors     = require('cors');
const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');

const app  = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'prescripto_secret_key';

// Updated to the more stable SRV connection string
const MONGO_URI = process.env.MONGO_URI || 
  "mongodb+srv://sirishapadal09_db_user:padala12345@ac-b4pxnnd.nairt6a.mongodb.net/prescripto?retryWrites=true&w=majority";

// Middleware
app.use(cors({ origin: '*' }));
app.use(express.json());

// ─── MongoDB Connection ───────────────────────────────────────
mongoose.connect(MONGO_URI)
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch(err => {
    console.error('❌ MongoDB connection error:', err.message);
    process.exit(1); // Exit if DB connection fails
  });

// ══════════════════════════════════════════════════════════════
//  MODELS (Updated with 'next' in hooks)
// ══════════════════════════════════════════════════════════════

const PatientSchema = new mongoose.Schema({
  name:     String,
  email:    { type: String, unique: true },
  password: { type: String, select: false },
  phone:    String,
  gender:   { type: String, default: '' },
  dob:      { type: String, default: '' },
  address:  { type: String, default: '' }
}, { timestamps: true });

// Added 'next' to prevent the save process from hanging
PatientSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (err) { next(err); }
});
const Patient = mongoose.model('Patient', PatientSchema);

const DoctorSchema = new mongoose.Schema({
  name:           String,
  email:          { type: String, unique: true },
  password:       { type: String, select: false },
  specialization: String,
  experience:     { type: String, default: '' },
  fee:            { type: String, default: '' },
  phone:          { type: String, default: '' },
  about:          { type: String, default: '' },
  address:        { type: String, default: '' },
  initials:       String,
  color:          { type: String, default: '#4361ee' },
  isAvailable:    { type: Boolean, default: true }
}, { timestamps: true });

DoctorSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  try {
    this.password = await bcrypt.hash(this.password, 12);
    next();
  } catch (err) { next(err); }
});
const Doctor = mongoose.model('Doctor', DoctorSchema);

const AppointmentSchema = new mongoose.Schema({
  patient:      { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  doctor:       { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  patName:      String,
  patPhone:     String,
  patEmail:     String,
  docName:      String,
  docSpec:      String,
  date:         String,
  time:         String,
  reason:       String,
  status:       { type: String, default: 'pending', enum: ['pending','confirmed','completed','cancelled'] },
  notes:        { type: String, default: '' },
  prescription: { type: String, default: '' },
  rating:       { type: Number, default: 0, min: 0, max: 5 },
  feedback:     { type: String, default: '' }
}, { timestamps: true });
const Appointment = mongoose.model('Appointment', AppointmentSchema);

const NotificationSchema = new mongoose.Schema({
  patient: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
  message: String,
  read:    { type: Boolean, default: false }
}, { timestamps: true });
const Notification = mongoose.model('Notification', NotificationSchema);

const WaitlistSchema = new mongoose.Schema({
  doctor:    { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor' },
  date:      String,
  name:      String,
  contact:   String,
  notified:  { type: Boolean, default: false }
}, { timestamps: true });
const Waitlist = mongoose.model('Waitlist', WaitlistSchema);

const ContactSchema = new mongoose.Schema({
  name: String, email: String, subject: { type: String, default: '' }, message: String
}, { timestamps: true });
const Contact = mongoose.model('Contact', ContactSchema);

// ══════════════════════════════════════════════════════════════
//  HELPERS & MIDDLEWARE
// ══════════════════════════════════════════════════════════════

const signToken = (id, role) => jwt.sign({ id, role }, JWT_SECRET, { expiresIn: '7d' });

const protect = (role) => async (req, res, next) => {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer '))
    return res.status(401).json({ success: false, message: 'Not authorised.' });
  try {
    const decoded = jwt.verify(auth.split(' ')[1], JWT_SECRET);
    if (role && decoded.role !== role)
      return res.status(403).json({ success: false, message: 'Access denied.' });
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ success: false, message: 'Token invalid or expired.' });
  }
};

async function notify(patientId, message) {
  try { await Notification.create({ patient: patientId, message }); } catch (_) {}
}

// ══════════════════════════════════════════════════════════════
//  ROUTES (PATIENT & DOCTOR)
// ══════════════════════════════════════════════════════════════

// Simplified logic for brevity—these match your previous route structure.
app.post('/api/patients/signup', async (req, res) => {
  try {
    const { name, email, phone, password } = req.body;
    if (!name || !email || !phone || !password)
      return res.status(400).json({ success: false, message: 'All fields required.' });
    const exists = await Patient.findOne({ email });
    if (exists) return res.status(409).json({ success: false, message: 'Email already exists.' });
    
    const patient = await Patient.create({ name, email, phone, password });
    const token = signToken(patient._id, 'patient');
    res.status(201).json({ success: true, token, user: { id: patient._id, name, email, role: 'patient' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/patients/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const patient = await Patient.findOne({ email }).select('+password');
    if (!patient || !(await bcrypt.compare(password, patient.password)))
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    const token = signToken(patient._id, 'patient');
    res.json({ success: true, token, user: { id: patient._id, name: patient.name, role: 'patient' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

app.post('/api/doctors/login', async (req, res) => {
  try {
    const { docId, email, password } = req.body;
    let doctor = docId ? await Doctor.findById(docId).select('+password') : await Doctor.findOne({ email }).select('+password');
    if (!doctor || !(await bcrypt.compare(password, doctor.password)))
      return res.status(401).json({ success: false, message: 'Invalid credentials.' });
    const token = signToken(doctor._id, 'doctor');
    res.json({ success: true, token, user: { id: doctor._id, name: doctor.name, role: 'doctor' } });
  } catch (err) { res.status(500).json({ success: false, message: err.message }); }
});

// Health Check
app.get('/api/health', (req, res) => res.json({ success: true, message: '🚀 Prescripto API v3 running!' }));

// Start Server
app.listen(PORT, () => {
  console.log(`\n🚀 Server running at http://localhost:${PORT}`);
  console.log(`📋 Health Check: http://localhost:${PORT}/api/health`);
});