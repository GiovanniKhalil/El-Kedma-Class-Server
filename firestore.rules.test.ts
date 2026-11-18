import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Security Rules Verification & Dirty Dozen Structural Guard Tests
 * Verifies that all 9 blueprint collections and all 12 adversarial attack vectors
 * are explicitly guarded in firestore.rules.
 */
describe('Firestore Security Rules Verification (Dirty Dozen & Blueprint Sync)', () => {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const draftPath = path.resolve(process.cwd(), 'DRAFT_firestore.rules');
  const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

  const rulesSource = fs.existsSync(rulesPath)
    ? fs.readFileSync(rulesPath, 'utf-8')
    : fs.readFileSync(draftPath, 'utf-8');
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));

  it('uses rules_version = 2 and global default-deny catch-all', () => {
    assert.match(rulesSource, /rules_version\s*=\s*'2'/);
    assert.match(rulesSource, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
  });

  it('has a match block for EVERY collection declared in firebase-blueprint.json', () => {
    const collectionPaths = Object.keys(blueprint.firestore || {});
    assert.ok(collectionPaths.length >= 10);
    for (const colPath of collectionPaths) {
      const colName = colPath.split('/')[1];
      assert.ok(
        rulesSource.includes(`match /${colName}/`),
        `Missing match block for blueprint collection: ${colName}`
      );
    }
  });

  it('Dirty Dozen #1 & #2: mandates email_verified == true and auth != null', () => {
    assert.match(rulesSource, /request\.auth != null/);
    assert.match(rulesSource, /request\.auth\.token\.email_verified == true/);
  });

  it('Dirty Dozen #3: prevents non-admin self-registration in /admins and /members', () => {
    assert.match(rulesSource, /match \/admins\/\{adminId\}[\s\S]*allow create: if isAdmin\(\)/);
    assert.match(rulesSource, /match \/members\/\{memberId\}[\s\S]*allow create: if isAdmin\(\)/);
  });

  it('Dirty Dozen #4 & #5: enforces hasAll + hasOnly and passwordHash (no plaintext password)', () => {
    assert.ok(rulesSource.includes('data.keys().hasAll('));
    assert.ok(rulesSource.includes('data.keys().hasOnly('));
    assert.ok(rulesSource.includes("'passwordHash'"));
    assert.ok(!rulesSource.includes("'password'"));
  });

  it('Dirty Dozen #6 & #7: enforces ownerUid integrity on create and immutability on update', () => {
    assert.ok(rulesSource.includes('incoming().ownerUid == request.auth.uid'));
    assert.ok(rulesSource.includes('incoming().ownerUid == existing().ownerUid'));
  });

  it('Dirty Dozen #8: enforces server-side request.time for createdAt and updatedAt', () => {
    assert.ok(rulesSource.includes('incoming().createdAt == request.time'));
    assert.ok(rulesSource.includes('incoming().updatedAt == request.time'));
    assert.ok(rulesSource.includes('incoming().createdAt == existing().createdAt'));
  });

  it('Dirty Dozen #9: locks terminal status on changeRequests', () => {
    assert.ok(rulesSource.includes("existing().status == 'pending'"));
    assert.ok(rulesSource.includes("incoming().status == 'pending'"));
  });

  it('Dirty Dozen #10: enforces isValidId regex and string/list bounds', () => {
    assert.ok(rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
    assert.ok(rulesSource.includes('data.pointsHistory.size() <= 200'));
    assert.ok(rulesSource.includes('data.weeks.size() <= 20'));
  });

  it('Dirty Dozen #11 & #12: blocks blanket reads/lists without resource.data ownership or admin', () => {
    assert.ok(!/allow read:\s*if\s*isSignedIn\(\)/.test(rulesSource));
    assert.ok(!/allow list:\s*if\s*isSignedIn\(\)/.test(rulesSource));
  });
});
