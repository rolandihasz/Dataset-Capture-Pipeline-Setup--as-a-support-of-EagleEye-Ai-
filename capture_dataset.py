import mss
import mss.tools
from PIL import Image
import time
import os
from datetime import datetime

# ==========================================
# CONFIGURATION
# ==========================================
# Update this to the current round number before running!
ROUND_NUMBER = 333

# Enter the coordinates for the main crop (the full 3-digit number)
# You can find these by running calibrate.py and inspecting calibration.png
X = 1740     # Left X coordinate
Y = 35     # Top Y coordinate
WIDTH = 140 # Total width of the 3 digits (e.g., if the box is 150px wide, each digit will be 50px)
HEIGHT = 110 # Height of the digits

# Output folder
OUTPUT_FOLDER = r"c:\Users\rolan\Documents\ai\numbers"
# ==========================================

def capture_and_split():
    if not os.path.exists(OUTPUT_FOLDER):
        os.makedirs(OUTPUT_FOLDER)
        
    print(f"============================================")
    print(f"Starting Dataset Capture for Round {ROUND_NUMBER}")
    print(f"Output Directory: {OUTPUT_FOLDER}")
    print(f"Coordinates: X={X}, Y={Y}, W={WIDTH}, H={HEIGHT}")
    print(f"============================================\n")
    print("Press Ctrl+C in this terminal to stop capturing.\n")
    
    with mss.mss() as sct:
        # Define the exact bounding box based on configuration
        monitor = {"top": Y, "left": X, "width": WIDTH, "height": HEIGHT}
        
        while True:
            try:
                # Generate unique timestamp
                timestamp = datetime.now().strftime("%H%M%S")
                
                # 1. Grab the image data from screen
                sct_img = sct.grab(monitor)
                
                # 2. Convert to PIL Image for splitting
                img = Image.frombytes("RGB", sct_img.size, sct_img.bgra, "raw", "BGRX")
                
                # 3. Calculate split widths
                chunk_width = WIDTH // 3
                
                # 4. Crop into 3 pieces (left, upper, right, lower)
                # Digit 1 (Hundreds)
                box1 = (0, 0, chunk_width, HEIGHT)
                digit1 = img.crop(box1)
                
                # Digit 2 (Tens)
                box2 = (chunk_width, 0, chunk_width * 2, HEIGHT)
                digit2 = img.crop(box2)
                
                # Digit 3 (Ones)
                box3 = (chunk_width * 2, 0, WIDTH, HEIGHT)
                digit3 = img.crop(box3)
                
                # 5. Save the chunks
                prefix = f"round{ROUND_NUMBER}_{timestamp}"
                
                d1_path = os.path.join(OUTPUT_FOLDER, f"{prefix}_hundreds.png")
                d2_path = os.path.join(OUTPUT_FOLDER, f"{prefix}_tens.png")
                d3_path = os.path.join(OUTPUT_FOLDER, f"{prefix}_ones.png")
                
                digit1.save(d1_path)
                digit2.save(d2_path)
                digit3.save(d3_path)
                
                print(f"[{datetime.now().strftime('%H:%M:%S')}] Captured {prefix} -> Saved 3 digits")
                
                # Wait 5 seconds
                time.sleep(5)
                
            except KeyboardInterrupt:
                print("\nCapture stopped by user.")
                break
            except Exception as e:
                print(f"Error occurred: {e}")
                time.sleep(5)

if __name__ == "__main__":
    capture_and_split()
