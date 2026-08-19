import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { createWorker } from 'tesseract.js';
import { recognizeRoundNumber, loadTemplates } from './chalkMatcher.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const CSV_FILE_PATH = path.join(__dirname, 'rounds.csv');
const DATALOGGER_FILE_PATH = path.join(__dirname, 'datalogger.csv');
const USE_USB_WEBCAM = true;
const WEBCAM_DEVICE = '/dev/video0';
const RTSP_URL = "rtsp://rolandihasz@gmail.com:Cecelegy1980@192.168.10.187/stream=1";
const IMAGE_PATH = path.join(__dirname, 'current_frame.jpg');

process.on('uncaughtException', (err) => {
  console.error('Unhandled Exception Caught:', err);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('Unhandled Rejection Caught at:', promise, 'reason:', reason);
});

// Crop Region of Interest (ROI) for camera stream
// Leave enabled: false to analyze the full monitor, or adjust x/y/width/height to focus tightly
let cropConfig = {
  width: 750,
  height: 450,
  x: 550,
  y: 350,
  enabled: false // Full frame by default so auto-detector finds the red chalk digits
};

let lastRoundNumber = -1;
let sseClients = [];
let isProcessing = false;

// Initialize CSV header if file doesn't exist
if (!fs.existsSync(CSV_FILE_PATH)) {
  fs.writeFileSync(CSV_FILE_PATH, 'Round,Timestamp,DurationMs\n');
}

// Initialize independent datalogger CSV if it doesn't exist
if (!fs.existsSync(DATALOGGER_FILE_PATH)) {
  fs.writeFileSync(DATALOGGER_FILE_PATH, 'Round,Timestamp\n');
}

app.post('/log', (req, res) => {
  const { round, timestamp, durationMs } = req.body;
  if (!round || !timestamp) {
    return res.status(400).send('Missing required fields');
  }

  const csvLine = `${round},${timestamp},${durationMs || 0}\n`;

  fs.appendFile(CSV_FILE_PATH, csvLine, (err) => {
    if (err) {
      console.error('Failed to write to CSV:', err);
      return res.status(500).send('Error writing to CSV');
    }
    console.log(`Saved Round ${round} to CSV.`);
    res.status(200).send('Logged successfully');
  });
});

// SSE Endpoint for React to listen to
app.get('/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  sseClients.push(res);

  req.on('close', () => {
    sseClients = sseClients.filter(client => client !== res);
  });
});

// Broadcast event to frontend
const triggerLapEvent = (newRoundNumber) => {
  sseClients.forEach(client => {
    client.write(`data: ${JSON.stringify({ type: 'ROUND_CHANGED', round: newRoundNumber })}\n\n`);
  });
};

const triggerOcrUpdateEvent = (rawText, parsedNumber) => {
  sseClients.forEach(client => {
    client.write(`data: ${JSON.stringify({ type: 'OCR_UPDATE', raw: rawText, parsed: parsedNumber })}\n\n`);
  });
};

const TEMP_IMAGE_PATH = path.join(__dirname, 'current_frame_tmp.jpg');

const captureFrame = () => {
  return new Promise((resolve) => {
    let vfFilters = [];
    if (cropConfig.enabled) {
      vfFilters.push(`crop=${cropConfig.width}:${cropConfig.height}:${cropConfig.x}:${cropConfig.y}`);
    }

    const vfOption = vfFilters.length > 0 ? `-vf "${vfFilters.join(',')}"` : '';
    const inputOption = USE_USB_WEBCAM
      ? `-f video4linux2 -input_format mjpeg -video_size 1920x1080 -i ${WEBCAM_DEVICE}`
      : `-rtsp_transport tcp -i "${RTSP_URL}"`;
    const cmd = `ffmpeg -y ${inputOption} -vframes 1 -q:v 2 ${vfOption} "${TEMP_IMAGE_PATH}"`;

    exec(cmd, { timeout: 3000 }, (error) => {
      if (error) {
        resolve(false);
      } else {
        try {
          if (fs.existsSync(TEMP_IMAGE_PATH)) {
            fs.renameSync(TEMP_IMAGE_PATH, IMAGE_PATH);
            resolve(true);
          } else {
            resolve(false);
          }
        } catch (e) {
          resolve(false);
        }
      }
    });
  });
};

const parseRoundNumber = (rawText) => {
  if (!rawText || typeof rawText !== 'string') return NaN;

  // 1. Check per-line for 3-digit numbers to avoid mixing with external timestamps
  const lines = rawText.split('\n');
  for (const line of lines) {
    const collapsedLine = line.replace(/\s+/g, '');
    const lineMatches = collapsedLine.match(/\d+/g);
    if (lineMatches) {
      for (const m of lineMatches) {
        if (m.length === 3) {
          const val = parseInt(m, 10);
          if (Number.isInteger(val) && val >= 350 && val <= 999) {
            return val;
          }
        }
      }
    }
  }

  // 2. If OCR split digits across separate lines or spaces (e.g. "3\n5\n0" or "3 5 0")
  const fullCollapsed = rawText.replace(/\s+/g, '');
  const fullMatches = fullCollapsed.match(/\d+/g);
  if (fullMatches) {
    for (const m of fullMatches) {
      if (m.length === 3) {
        const val = parseInt(m, 10);
        if (Number.isInteger(val) && val >= 350 && val <= 999) {
          return val;
        }
      }
    }
  }

  return NaN;
};

let consecutiveCandidate = -1;
let consecutiveCount = 0;

const runOCR = async () => {
  if (fs.existsSync(IMAGE_PATH)) {
    try {
      let extractedNumber = NaN;
      let rawInfo = '';

      const matchResult = await recognizeRoundNumber(IMAGE_PATH);
      if (matchResult && matchResult.success && Number.isInteger(matchResult.number)) {
        const minConf = Math.min(...matchResult.confidences);
        const avgConf = matchResult.confidences.reduce((a, b) => a + b, 0) / 3;

        // Require at least 0.65 average and 0.55 min confidence
        if (avgConf >= 0.65 && minConf >= 0.55) {
          extractedNumber = matchResult.number;
          rawInfo = `Chalk Match: ${matchResult.digits.join('')} (conf: ${matchResult.confidences.join(', ')})`;
        } else {
          rawInfo = `Chalk Low Conf: ${matchResult.digits.join('')} (avg: ${avgConf.toFixed(2)}, min: ${minConf.toFixed(2)})`;
        }
      } else {
        rawInfo = `No Chalk Detected`;
      }

      console.log(`${rawInfo} -> Parsed: ${isNaN(extractedNumber) ? 'None' : extractedNumber}`);
      triggerOcrUpdateEvent(rawInfo, isNaN(extractedNumber) ? 'None' : extractedNumber);

      if (!isNaN(extractedNumber) && extractedNumber >= 350 && extractedNumber <= 999) {
        if (extractedNumber === consecutiveCandidate) {
          consecutiveCount++;
        } else {
          consecutiveCandidate = extractedNumber;
          consecutiveCount = 1;
        }

        // Require 3 consecutive frames to confirm a baseline or round change
        if (consecutiveCount >= 3) {
          if (lastRoundNumber === -1) {
            lastRoundNumber = extractedNumber;
            console.log(`Baseline round locked to ${lastRoundNumber}`);
          } else if (extractedNumber !== lastRoundNumber) {
            // Normal increment: 1 to 3 rounds higher
            if (extractedNumber > lastRoundNumber && (extractedNumber - lastRoundNumber) <= 3) {
              console.log(`Round changed from ${lastRoundNumber} to ${extractedNumber}! Triggering lap...`);
              triggerLapEvent(extractedNumber);

              const timestamp = new Date().toISOString();
              const logLine = `${extractedNumber},${timestamp}\n`;
              fs.appendFile(DATALOGGER_FILE_PATH, logLine, (err) => {
                if (err) console.error('Failed to write to datalogger.csv:', err);
                else console.log(`Independently logged Round ${extractedNumber} to datalogger.csv`);
              });
              lastRoundNumber = extractedNumber;
            } else if (consecutiveCount >= 4) {
              // Resync baseline if a different number persisted for 4+ consecutive frames
              console.log(`Resyncing baseline from ${lastRoundNumber} to persistent round ${extractedNumber}`);
              lastRoundNumber = extractedNumber;
            } else {
              console.log(`Ignoring jump: was ${lastRoundNumber}, read ${extractedNumber}`);
            }
          }
        }
      } else {
        consecutiveCandidate = -1;
        consecutiveCount = 0;
      }
    } catch (e) {
      console.error('Recognition Error:', e);
    }
  }
};

const startPolling = async () => {
  console.log('Loading Zombies chalk templates...');
  try {
    await loadTemplates();
    console.log('Chalk templates loaded successfully. Starting recognition polling...');
  } catch (err) {
    console.warn('Failed to load chalk templates:', err);
  }

  setInterval(async () => {
    if (isProcessing) return; // Prevent overlap
    isProcessing = true;

    const success = await captureFrame();
    if (success) {
      await runOCR();
    }

    isProcessing = false;
  }, 1000);
};

const PORT = 3001;
app.listen(PORT, () => {
  console.log(`Logging server running on http://localhost:${PORT}`);
  startPolling();
});
