import mongoose from 'mongoose';

export const viewer = 'Public Viewer';
export const administrator = 'Environmental Administrator';
export const roles = [viewer, 'Environmental Researcher', 'City Authority Officer', administrator];

const schema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
  role: { type: String, enum: roles, default: viewer, required: true },
  organisation: { type: String, default: '', maxlength: 100 },
  phone: { type: String, default: '', maxlength: 30 },
  bio: { type: String, default: '', maxlength: 280 },
  authVersion: { type: Number, default: 0, required: true },
}, { timestamps: true });

export const User = mongoose.model('User', schema);

// Never return a whole database record to the browser.
export function publicProfile({ _id, email, name, organisation, role, phone, bio }) {
  return { id: String(_id), email, name, organisation, role, phone, bio };
}

export const mongoUsers = {
  create: fields => User.create(fields),
  credentials: email => User.findOne({ email }).select('+passwordHash').lean(),
  byId: id => User.findById(id).lean(),
  update: (user, fields) => User.findOneAndUpdate(
    { _id: user._id, authVersion: user.authVersion },
    { $set: fields }, { returnDocument: 'after', runValidators: true },
  ).lean(),
  revoke: user => User.updateOne(
    { _id: user._id, authVersion: user.authVersion }, { $inc: { authVersion: 1 } },
  ),
  count: () => User.countDocuments(),
};
