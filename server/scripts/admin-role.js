import { administrator, viewer } from '../src/auth/users.js';

// Local development operator only. This function is deliberately outside the HTTP router.
export async function changeAdminRole({ model, action, email, id, confirm }) {
  if (!['grant', 'revoke'].includes(action)) throw new Error('Unknown action');
  if (typeof email !== 'string' || typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) {
    return 'invalid';
  }
  const match = { _id: id, email: email.trim().toLowerCase() };
  const account = await model.findOne(match).select('role authVersion').lean();
  if (!account) return 'missing';
  const [from, to] = action === 'grant' ? [viewer, administrator] : [administrator, viewer];
  if (account.role === to) return 'unchanged';
  if (account.role !== from) return 'ineligible';
  if (await confirm({ from, to }) !== action.toUpperCase()) return 'cancelled';

  // Recheck the identity, current role and session version in the same write.
  const result = await model.updateOne(
    { ...match, role: from, authVersion: account.authVersion },
    { $set: { role: to }, $inc: { authVersion: 1 } },
    { runValidators: true, upsert: false },
  );
  return result.modifiedCount === 1 ? 'changed' : 'conflict';
}
