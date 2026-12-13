// Marks a Reyva team member as an ID reviewer (or removes them), by the email they sign in with.
// Run from functions/ with a service account key for the project (Firebase console → Project
// settings → Service accounts → Generate new private key):
//   GOOGLE_APPLICATION_CREDENTIALS=key.json npm run reviewer -- add someone@example.com
//   GOOGLE_APPLICATION_CREDENTIALS=key.json npm run reviewer -- remove someone@example.com
// The person signs out and in again on the review page for the change to apply.
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

async function main() {
  const [action, email] = process.argv.slice(2);
  if (!['add', 'remove'].includes(action) || !email) {
    console.error('Usage: npm run reviewer -- add|remove <email>');
    process.exit(1);
  }
  initializeApp();
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);
  const claims = { ...(user.customClaims ?? {}) };
  if (action === 'add') claims.reviewer = true;
  else delete claims.reviewer;
  await auth.setCustomUserClaims(user.uid, claims);
  console.log(`${email} ${action === 'add' ? 'is now a reviewer' : 'is no longer a reviewer'}.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
