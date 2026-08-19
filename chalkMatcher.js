import sharp from 'sharp';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const TEMPLATE_DIR = path.join(__dirname, 'templates');
const TEMPLATE_WIDTH = 64;
const TEMPLATE_HEIGHT = 96;

let templatesLoaded = false;
const templateData = {};

/**
 * Loads all 10 canonical chalk templates (0-9) into memory.
 */
export async function loadTemplates() {
  if (templatesLoaded) return;

  for (let d = 0; d <= 9; d++) {
    const tplPath = path.join(TEMPLATE_DIR, `${d}.png`);
    if (!fs.existsSync(tplPath)) {
      throw new Error(`Missing template file: ${tplPath}`);
    }

    const { data } = await sharp(tplPath)
      .resize(TEMPLATE_WIDTH, TEMPLATE_HEIGHT, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer({ resolveWithObject: true });

    templateData[d] = data;
  }

  templatesLoaded = true;
}

/**
 * Computes Dice Similarity Coefficient between a candidate slot and a template.
 */
function computeDiceScore(slotBuffer, templateBuffer) {
  let inter = 0, c1 = 0, c2 = 0;
  const len = slotBuffer.length;

  for (let i = 0; i < len; i++) {
    const p1 = slotBuffer[i] > 128 ? 1 : 0;
    const p2 = templateBuffer[i] > 128 ? 1 : 0;
    if (p1) c1++;
    if (p2) c2++;
    if (p1 && p2) inter++;
  }

  return (c1 + c2) > 0 ? (2 * inter) / (c1 + c2) : 0;
}

/**
 * Matches a single digit slot against templates 0-9.
 */
function classifyDigitSlot(slotBuffer, slotWidth, slotHeight) {
  const aspect = slotWidth / Math.max(1, slotHeight);

  // Quick aspect ratio check for narrow digit '1'
  if (aspect < 0.35) {
    let activePixels = 0;
    for (let i = 0; i < slotBuffer.length; i++) {
      if (slotBuffer[i] > 128) activePixels++;
    }
    if (activePixels > 250) {
      return { digit: 1, confidence: 0.95, scores: { 1: 0.95 } };
    }
  }

  // Calculate geometric distribution in 64x96 template space
  let left = 0, right = 0, top = 0, bottom = 0, br = 0, bl = 0, tr = 0, tl = 0, total = 0;
  for (let y = 0; y < TEMPLATE_HEIGHT; y++) {
    for (let x = 0; x < TEMPLATE_WIDTH; x++) {
      if (slotBuffer[y * TEMPLATE_WIDTH + x] > 128) {
        total++;
        if (x < 28) left++;
        if (x > 36) right++;
        if (y < 40) top++;
        if (y > 55) bottom++;

        if (x >= 32 && y >= 48) br++;
        if (x < 32 && y >= 48) bl++;
        if (x >= 32 && y < 48) tr++;
        if (x < 32 && y < 48) tl++;
      }
    }
  }

  const rightRatio = right / Math.max(1, left + right);
  const topRatio = top / Math.max(1, top + bottom);
  const brRatio = br / Math.max(1, total);
  const blRatio = bl / Math.max(1, total);

  const scores = {};
  let bestDigit = -1;
  let bestScore = -1;

  for (let d = 0; d <= 9; d++) {
    let score = computeDiceScore(slotBuffer, templateData[d]);

    // Topological adjustments:
    // Digit 3: Heavy right side (>70% right pixels, left side empty)
    if (d === 3 && rightRatio > 0.70) score += 0.20;
    if (d === 3 && rightRatio < 0.50) score -= 0.25;

    // Digit 7: Top heavy, bottom-right almost empty
    if (d === 7 && topRatio > 0.55 && brRatio < 0.15) score += 0.20;
    if (d === 7 && brRatio > 0.25) score -= 0.20;

    // Digit 6: Bottom loop (both bottom-left and bottom-right filled)
    if (d === 6 && brRatio > 0.20 && blRatio > 0.20) score += 0.10;

    // Digit 2: Rounded top, bottom base
    if (d === 2 && blRatio > 0.20 && rightRatio < 0.60) score += 0.15;

    scores[d] = Math.round(score * 100) / 100;

    if (score > bestScore) {
      bestScore = score;
      bestDigit = d;
    }
  }

  return {
    digit: bestDigit,
    confidence: Math.round(bestScore * 100) / 100,
    scores
  };
}

/**
 * Recognizes a 3-digit round number from an image path or buffer.
 */
export async function recognizeRoundNumber(imageInput) {
  await loadTemplates();

  // Load image with sharp
  const image = sharp(imageInput);
  const { data, info } = await image
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const { width, height, channels } = info;

  // 1. Color filtering: Isolate vibrant red chalk strokes (avoiding background flares & monitor glare)
  let minX = width, maxX = 0, minY = height, maxY = 0;
  const binaryMask = Buffer.alloc(width * height);
  let activePixels = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const diff = r - Math.max(g, b);
      const isChalkStroke = (r > 140 && diff > 50 && r > g * 1.4 && r > b * 1.4 && (g + b) < 280);

      if (isChalkStroke) {
        binaryMask[y * width + x] = 255;
        activePixels++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      } else {
        binaryMask[y * width + x] = 0;
      }
    }
  }

  // Clip right boundary to at most 2000px wide to eliminate monitor bezel reflections
  maxX = Math.min(maxX, minX + 2000);

  const bboxWidth = maxX - minX;
  const bboxHeight = maxY - minY;

  if (activePixels < 500 || bboxWidth < 100 || bboxHeight < 80) {
    return {
      success: false,
      number: NaN,
      digits: null,
      reason: 'No round digits detected'
    };
  }

  const cw = bboxWidth;
  const ch = bboxHeight;

  // 2. Natural-valley horizontal slot boundaries:
  // Slot 1 (Hundreds): x = 0 .. 32%
  // Slot 2 (Tens):     x = 28% .. 66%
  // Slot 3 (Ones):     x = 62% .. 100%
  const slots = [
    { name: 'Hundreds', x1: 0, x2: Math.floor(cw * 0.32) },
    { name: 'Tens',     x1: Math.floor(cw * 0.28), x2: Math.floor(cw * 0.66) },
    { name: 'Ones',     x1: Math.floor(cw * 0.62), x2: cw }
  ];

  async function getSlotBuffer(x1, x2) {
    let dMinX = x2, dMaxX = x1, dMinY = ch, dMaxY = 0;
    let count = 0;

    for (let y = 0; y < ch; y++) {
      for (let x = x1; x < x2; x++) {
        const srcX = minX + x;
        const srcY = minY + y;
        if (binaryMask[srcY * width + srcX] > 128) {
          count++;
          if (x < dMinX) dMinX = x;
          if (x > dMaxX) dMaxX = x;
          if (y < dMinY) dMinY = y;
          if (y > dMaxY) dMaxY = y;
        }
      }
    }

    if (count < 30 || dMaxX <= dMinX || dMaxY <= dMinY) {
      return {
        buf: Buffer.alloc(TEMPLATE_WIDTH * TEMPLATE_HEIGHT),
        width: 1,
        height: 1
      };
    }

    const sw = Math.max(1, dMaxX - dMinX);
    const sh = Math.max(1, dMaxY - dMinY);

    const buf = await sharp(binaryMask, { raw: { width, height, channels: 1 } })
      .extract({ left: minX + dMinX, top: minY + dMinY, width: sw, height: sh })
      .resize(TEMPLATE_WIDTH, TEMPLATE_HEIGHT, { fit: 'fill' })
      .grayscale()
      .raw()
      .toBuffer();

    return { buf, width: sw, height: sh };
  }

  const slot1 = await getSlotBuffer(slots[0].x1, slots[0].x2);
  const slot2 = await getSlotBuffer(slots[1].x1, slots[1].x2);
  const slot3 = await getSlotBuffer(slots[2].x1, slots[2].x2);

  // 3. Classify each slot
  const res1 = classifyDigitSlot(slot1.buf, slot1.width, slot1.height);
  const res2 = classifyDigitSlot(slot2.buf, slot2.width, slot2.height);
  const res3 = classifyDigitSlot(slot3.buf, slot3.width, slot3.height);

  const parsedNum = res1.digit * 100 + res2.digit * 10 + res3.digit;
  const isValidRange = Number.isInteger(parsedNum) && parsedNum >= 350 && parsedNum <= 999;

  return {
    success: isValidRange,
    number: isValidRange ? parsedNum : NaN,
    rawNumber: parsedNum,
    digits: [res1.digit, res2.digit, res3.digit],
    confidences: [res1.confidence, res2.confidence, res3.confidence],
    bbox: { x: minX, y: minY, width: bboxWidth, height: bboxHeight }
  };
}
