import mss
import mss.tools
import os
import time

OUTPUT_FILE = r"c:\Users\rolan\Documents\ai\calibration.png"

def calibrate():
    with mss.mss() as sct:
        # Get the primary monitor (index 1)
        # Note: If you have multiple monitors and OBS is on another monitor, 
        # you may need to change this index to 2, 3, etc. or just use index 0 for all monitors.
        monitor = sct.monitors[1]
        
        print("Waiting 5 seconds for you to Alt+Tab to the game...")
        time.sleep(5)
        print("Taking a full-screen screenshot...")
        sct_img = sct.grab(monitor)
        
        mss.tools.to_png(sct_img.rgb, sct_img.size, output=OUTPUT_FILE)
        print(f"\n✅ Saved screenshot to: {OUTPUT_FILE}")
        print("\n--- NEXT STEPS ---")
        print("1. Open calibration.png in MS Paint (or similar).")
        print("2. Hover your mouse over the top-left corner of the 3-digit round number.")
        print("3. Note the X and Y coordinates (shown at the bottom-left of Paint).")
        print("4. Use the select tool to draw a box around the 3 digits.")
        print("5. Note the Width and Height of your selection (shown at the bottom of Paint).")
        print("6. Open capture_dataset.py and update the X, Y, WIDTH, and HEIGHT variables!")

if __name__ == "__main__":
    calibrate()
