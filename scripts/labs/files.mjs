// Копия scripts/labs/files.mjs из parts.lab.proto-4 (bb9b60f, MIT); опись — каталог standards/shared/.
import assert from 'node:assert/strict';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { docPath } from './sync-plan.mjs';

export const digest = (bytes, algorithm) => createHash(algorithm).update(bytes).digest('hex');
export function readJson(path) {
  assert.ok(lstatSync(path).size <= 2_000_000, 'JSON input exceeds 2MB');
  return JSON.parse(readFileSync(path, 'utf8'));
}
export function readDocument(root, path) {
  assert.ok(docPath(path), 'Invalid document path');
  let target = resolve(root);
  for (const part of path.split('/')) {
    target = join(target, part);
    assert.ok(!lstatSync(target).isSymbolicLink(), 'Document symlinks are not allowed');
  }
  const stat = lstatSync(target);
  assert.ok(stat.isFile() && stat.size <= 2_000_000, 'Document must be a file <=2MB');
  return readFileSync(target);
}
export function inventory(root) {
  const result = [];
  for (const directory of ['standards/shared']) {
    for (const part of ['standards', directory]) {
      assert.ok(!lstatSync(resolve(root, part)).isSymbolicLink(), 'Document directory symlinks are not allowed');
    }
    for (const name of readdirSync(resolve(root, directory))) {
      const path = `${directory}/${name}`;
      if (!name.endsWith('.md')) continue;
      const bytes = readDocument(root, path);
      result.push({ path, sha256: digest(bytes, 'sha256'), md5: digest(bytes, 'md5') });
    }
  }
  return result;
}
