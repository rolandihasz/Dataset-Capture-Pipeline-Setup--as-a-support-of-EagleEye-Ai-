import sys
import mss
from PIL import Image

def capture(output_path, x=None, y=None, width=None, height=None):
    with mss.mss() as sct:
        # Get the primary monitor
        # Using monitors[1] as it is standard for the primary display
        monitor = sct.monitors[1]
        
        if x is not None and y is not None and width is not None and height is not None:
            # Note: The bounding box must be relative to the monitor's coordinates
            monitor_box = {
                "top": monitor["top"] + y,
                "left": monitor["left"] + x,
                "width": width,
                "height": height
            }
            sct_img = sct.grab(monitor_box)
        else:
            sct_img = sct.grab(monitor)
            
        # Convert to PIL Image (as requested) and save
        img = Image.frombytes("RGB", sct_img.size, sct_img.bgra, "raw", "BGRX")
        img.save(output_path)

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python capture_screen.py <output_path> [x y width height]")
        sys.exit(1)
        
    output_path = sys.argv[1]
    
    if len(sys.argv) == 6:
        try:
            x = int(sys.argv[2])
            y = int(sys.argv[3])
            width = int(sys.argv[4])
            height = int(sys.argv[5])
            capture(output_path, x, y, width, height)
        except ValueError:
            print("Error: x, y, width, and height must be integers.")
            sys.exit(1)
    else:
        capture(output_path)
