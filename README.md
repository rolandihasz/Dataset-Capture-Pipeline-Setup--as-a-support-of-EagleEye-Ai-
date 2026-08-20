# Dataset Capture Pipeline Setup

I have successfully created the Python scripts to automate capturing and splitting your screen for your Convolutional Neural Network dataset!

## What was done:
1. **Installed Dependencies**: Installed `mss` (for fast screen capture) and `Pillow` (for image cropping).
2. **Created Calibration Script**: Created `calibrate.py` to help you find the exact `X, Y, Width, Height` of the round number on your screen.
3. **Created Capture Script**: Created `capture_dataset.py` which will run in a loop, take a screenshot every 5 seconds, crop the number, split it into 3 parts, and save them to the `numbers` folder.

## How to use it:

### Step 1: Calibrate
We need to tell the script exactly *where* to crop.
1. Make sure OBS or your game is open and the round number is visible on screen.
2. Open a terminal in `c:\Users\rolan\Documents\ai\` and run:
   ```bash
   python calibrate.py
   ```
3. This will create a file named `calibration.png` in your folder. Open this image in **MS Paint** (or any image editor).
4. Find the `X` and `Y` coordinates of the top-left corner of the round number.
5. Draw a box around the entire 3-digit number to find its `Width` and `Height`.

### Step 2: Configure
Open [`capture_dataset.py`](file:///c:/Users/rolan/Documents/ai/capture_dataset.py) in your editor. At the top of the file, you will see a configuration section:
```python
ROUND_NUMBER = 294

X = 100     # Left X coordinate
Y = 100     # Top Y coordinate
WIDTH = 150 # Total width of the 3 digits
HEIGHT = 50 # Height of the digits
```
Update these numbers with the values you found in Step 1.

### Step 3: Start Capturing!
Once the configuration is updated, just run the script:
```bash
python capture_dataset.py
```
It will automatically save 3 images every 5 seconds into your `numbers` folder! When you're ready to stop, just press `Ctrl+C` in the terminal.

Let me know if you need any adjustments to how it splits the images or anything else!
# Screen Capture and Digit Splitting Pipeline

I will create a script that captures your screen every 5 seconds, crops the round number, splits it into 3 individual digit images, and saves them for you to manually sort later. This is perfect for building a dataset for your Convolutional Neural Network!

## User Review
## Open Questions

1. **Python vs Node.js**: Your directory contains several Javascript files (`server.js`, `test_ocr.js`), but building CNNs is typically done in Python. I am proposing to write this capture script in **Python** using `mss` (for fast screen capture) and `Pillow` (for image cropping/saving). Does that work for you, or do you strictly need a Node.js script?
2. **Finding the Coordinates**: We need to know exactly *where* on the screen the round number is located. My plan is to also provide a tiny "calibration" script that takes a single full-screen image so you can open it in an image editor (like Paint) and find the exact `X, Y, Width, and Height` of the number. Does that sound like a good approach?

## Proposed Changes

### Configuration
I will create a configuration section at the top of the script where you can easily update the current round number (e.g., `294`) so the files are named properly. 

### Scripts
#### [NEW] `capture_dataset.py`
This will be the main script. It will:
- Run in a loop, pausing for 5 seconds between captures.
- Capture the primary monitor.
- Crop the image to your specific `X, Y, Width, Height` box.
- Split that cropped image into 3 equal pieces (Width / 3).
- Save them into `c:\Users\rolan\Documents\ai\numbers\` with names like:
  - `round294_12345_digit1.png` (hundreds)
  - `round294_12345_digit2.png` (tens)
  - `round294_12345_digit3.png` (ones)

#### [NEW] `calibrate.py`
A simple 1-line script that just takes a full-screen screenshot and saves it as `calibration.png` so you can find the coordinates for the main script.

## Verification Plan

### Automated Tests
- N/A

### Manual Verification
- We will run `calibrate.py` to get the coordinates.
- We will set the coordinates in `capture_dataset.py` and run it for a few seconds to verify that the 3 image chunks are being saved correctly into the `numbers` folder and contain perfectly separated digits.
