'use strict';
const fs = require('fs');
const path = require('path');

/** Atomic checkpoint write (tmp + rename) so a kill mid-write cannot corrupt state. */
function saveCheckpoint(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, file);
}
function loadCheckpoint(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}
function clearCheckpoint(file) { try { fs.unlinkSync(file); } catch { /* already gone */ } }
module.exports = { saveCheckpoint, loadCheckpoint, clearCheckpoint };
