import { Station } from './model.js';
import { stations } from './seed-data.js';

export async function seedStations() {
  const records = stations.map(({ id, ...fields }) => new Station({ _id: id, ...fields }));
  await Promise.all(records.map(record => record.validate()));
  let inserted = 0;
  for (const record of records) {
    const now = new Date();
    const result = await Station.updateOne(
      { _id: record._id },
      { $setOnInsert: { ...record.toObject(), createdAt: now, updatedAt: now } },
      { upsert: true, timestamps: false },
    );
    inserted += result.upsertedCount;
  }
  return inserted;
}
