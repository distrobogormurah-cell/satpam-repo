const test = require('node:test');
const assert = require('node:assert');
const { renderReport } = require('../src/agents.js');

test('renderReport includes verified file name and suggestions section', () => {
  const verified = [
    { type: 'TODO', file: 'src/app.js', line: 1, message: 'check this', evidence: '// TODO: check this' }
  ];
  const rejected = [];

  const markdown = renderReport(verified, rejected);

  assert.strictEqual(typeof markdown, 'string');
  assert.strictEqual(markdown.includes('src/app.js'), true, 'Markdown must contain a verified finding file name');
  assert.strictEqual(markdown.includes('Suggestions'), true, 'Markdown must contain a suggestions section');
});
