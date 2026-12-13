// Check both Mongoose state and a live ping. No application records are written.
export async function checkDatabase(connection) {
  if (connection.readyState !== 1 || !connection.db) return false;
  try {
    const reply = await connection.db.command({ ping: 1 }, { timeoutMS: 3000 });
    return reply.ok === 1;
  } catch {
    return false;
  }
}
