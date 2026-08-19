import { createWorker } from 'tesseract.js';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function test() {
  const worker = await createWorker('eng');
  await worker.setParameters({
    tessedit_char_whitelist: '0123456789',
  });
  const { data: { text } } = await worker.recognize(path.join(__dirname, 'crop_test.jpg'));
  console.log("RAW TEXT PROCESSED:");
  console.log(JSON.stringify(text));
  await worker.terminate();
}
test();
