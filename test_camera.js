import { exec } from 'child_process';
import { createWorker } from 'tesseract.js';
import fs from 'fs';

const RTSP_URL = "rtsp://rolandihasz@gmail.com:Cecelegy1980@192.168.10.187/stream=1";
const IMAGE_PATH = "test_frame.jpg";

async function testOCR() {
  console.log("📸 Capturing frame from camera...");

  // To ignore the timestamp at the top left, we can crop the image!
  // crop=width:height:x:y
  // ADVANCED FILTER (No Crop!):
  // 1. Isolate red outlines by subtracting green/blue to remove the white glare (colorchannelmixer=rr=1:rg=-1:rb=-1)
  //    This ALSO automatically deletes the white timestamp overlay!
  // 2. Convert to grayscale and threshold to make it plain black on white for OCR
  const COLOR_FILTER = '-vf "colorchannelmixer=rr=1:rg=0:rb=0,format=gray,normalize,negate"';

  // You can toggle between USB Webcam and IP Camera here:
  // USB Webcam (Linux):
  const WEBCAM_DEVICE = '/dev/video0';
  await new Promise((resolve) => {
    exec(`ffmpeg -y -f video4linux2 -input_format mjpeg -video_size 1920x1080 -i ${WEBCAM_DEVICE} -vframes 1 -q:v 2 ${COLOR_FILTER} "${IMAGE_PATH}"`, { timeout: 3000 }, resolve);
  });

  // IP Camera (RTSP):
  // await new Promise((resolve) => {
  //   exec(`ffmpeg -y -rtsp_transport tcp -i "${RTSP_URL}" -vframes 1 -q:v 2 ${COLOR_FILTER} "${IMAGE_PATH}"`, { timeout: 3000 }, resolve);
  // });

  if (!fs.existsSync(IMAGE_PATH)) {
    console.log("❌ Failed to capture image from camera stream.");
    return;
  }

  console.log("✅ Frame captured. Running OCR...");
  const worker = await createWorker('eng');
  await worker.setParameters({
    tessedit_char_whitelist: '0123456789',
    tessedit_pageseg_mode: '8', // Treat the image as a single word (better for numbers)
  });

  const { data: { text } } = await worker.recognize(IMAGE_PATH);
  console.log("\n--- OCR RAW OUTPUT ---");
  console.log(text.trim());
  console.log("----------------------\n");

  const matches = text.match(/\d+/g);
  let extractedNumber = "None";
  if (matches) {
    const validNumbers = matches.filter(n => {
      const num = parseInt(n, 10);
      return n.length === 3 && Number.isInteger(num) && num >= 350 && num <= 999;
    });
    if (validNumbers.length > 0) {
      extractedNumber = parseInt(validNumbers[0], 10);
    }
  }

  console.log(`🎯 Number we would extract as the lap: ${extractedNumber}`);
  await worker.terminate();
  console.log("Done! You can check 'test_frame.jpg' to see exactly what the camera saw.");
}

testOCR();
