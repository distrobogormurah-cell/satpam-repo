const fs = require('fs');
const path = require('path');

function saveCheckpoint(dir, data) {
  const resolvedDir = path.resolve(dir);
  if (!fs.existsSync(resolvedDir)) {
    fs.mkdirSync(resolvedDir, { recursive: true });
  }

  const checkpointPath = path.join(resolvedDir, 'checkpoint.json');
  const tmpPath = path.join(resolvedDir, `checkpoint.json.tmp.${Date.now()}_${Math.random().toString(36).slice(2)}`);

  const jsonStr = JSON.stringify(data, null, 2);
  fs.writeFileSync(tmpPath, jsonStr, 'utf8');
  fs.renameSync(tmpPath, checkpointPath);
}

function loadCheckpoint(dir) {
  const resolvedDir = path.resolve(dir);
  const checkpointPath = path.join(resolvedDir, 'checkpoint.json');
  try {
    if (!fs.existsSync(checkpointPath)) {
      return null;
    }
    const content = fs.readFileSync(checkpointPath, 'utf8');
    return JSON.parse(content);
  } catch (err) {
    return null;
  }
}

module.exports = { saveCheckpoint, loadCheckpoint };
