import { createInterface } from 'node:readline/promises';
import mongoose from 'mongoose';
import { operatorConfig } from './operator-config.js';
import { User } from '../src/auth/users.js';
import { changeAdminRole } from './admin-role.js';

const demo = process.argv[2] === '--demo';
const action = process.argv[demo ? 3 : 2];
const messages = {
  invalid: 'Enter the 24 hexadecimal characters of the account ID only.',
  missing: 'No account matches both the email and ID. Check the selected database.',
  unchanged: 'The account already has the requested role.',
  ineligible: 'This command only changes Public Viewer and Environmental Administrator roles.',
  cancelled: 'Cancelled. No role changed.',
  conflict: 'Account changed during confirmation. Check the record and try again.',
  changed: 'Role updated. Previous tokens are invalid. Sign in again.',
};

async function main() {
  if (!['grant', 'revoke'].includes(action) || !process.stdin.isTTY) {
    console.error('Run npm run admin -- grant or npm run admin -- revoke in an interactive server terminal.');
    process.exitCode = 1;
    return;
  }
  const config = operatorConfig(demo);
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    console.log('Database:', config.dbName, 'Use a test account you own. Never enter a password here.');
    const email = await terminal.question('Verdance sign-in email: ');
    const id = (await terminal.question('Matching user _id from Compass (24 characters): ')).trim();
    await mongoose.connect(config.uri, {
      dbName: config.dbName, serverSelectionTimeoutMS: 8000,
      autoIndex: false, autoCreate: false, maxPoolSize: 2,
    });
    const status = await changeAdminRole({
      model: User, action, email, id,
      confirm: ({ from, to }) => {
        console.log(from + ' -> ' + to + '. This signs the account out on all devices.');
        return terminal.question('Type ' + action.toUpperCase() + ' to confirm, or press Enter to cancel: ');
      },
    });
    console.log(messages[status]);
    if (!['changed', 'unchanged', 'cancelled'].includes(status)) process.exitCode = 1;
  } finally {
    terminal.close();
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error('Could not confirm the update. Check the account role in Compass, database access and server settings.');
  process.exitCode = 1;
});
