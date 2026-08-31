import tkinter as tk
from tkinter import filedialog
from PIL import Image

def main():
    root = tk.Tk()
    root.withdraw()
    
    print("Please select the image file where you drew the 3-pixel green lines...")
    file_path = filedialog.askopenfilename(
        title="Select Image with Green Lines",
        filetypes=[("Image files", "*.png *.jpg *.jpeg *.bmp")]
    )
    
    if not file_path:
        print("No file selected. Exiting.")
        return
        
    print(f"Loading image: {file_path}")
    try:
        img = Image.open(file_path).convert("RGB")
    except Exception as e:
        print(f"Failed to load image: {e}")
        return
        
    width, height = img.size
    
    # We will search for green pixels
    # The lines are thin (3 pixels), so there won't be too many pixels.
    green_pixels = []
    
    # Load pixel data for faster access
    pixels = img.load()
    
    for y in range(height):
        for x in range(width):
            r, g, b = pixels[x, y]
            # Simple threshold for green
            if g > 100 and r < 80 and b < 80:
                green_pixels.append((x, y))
                
    if not green_pixels:
        print("No green lines found in the image!")
        return
        
    # Histogram of x and y coordinates to find continuous lines
    x_counts = {}
    y_counts = {}
    for x, y in green_pixels:
        x_counts[x] = x_counts.get(x, 0) + 1
        y_counts[y] = y_counts.get(y, 0) + 1
        
    # A continuous 3-pixel line will have a very high count in its respective axis.
    # Let's find the maximum count to set a dynamic threshold.
    max_x_count = max(x_counts.values()) if x_counts else 0
    max_y_count = max(y_counts.values()) if y_counts else 0
    
    # Threshold to filter out noise (e.g. 30% of the longest line)
    x_threshold = max_x_count * 0.3
    y_threshold = max_y_count * 0.3
    
    valid_xs = [x for x, count in x_counts.items() if count > x_threshold]
    valid_ys = [y for y, count in y_counts.items() if count > y_threshold]
    
    if not valid_xs or not valid_ys:
        print("Could not find continuous grid lines.")
        return
        
    valid_xs.sort()
    valid_ys.sort()
    
    def group_coordinates(coords, max_gap=5):
        groups = []
        current_group = [coords[0]]
        for c in coords[1:]:
            if c - current_group[-1] <= max_gap:
                current_group.append(c)
            else:
                groups.append(current_group)
                current_group = [c]
        groups.append(current_group)
        
        # Calculate the center of each line (since they are ~3 pixels wide)
        lines = [sum(g) // len(g) for g in groups]
        return lines

    vertical_lines = group_coordinates(valid_xs)
    horizontal_lines = group_coordinates(valid_ys)
    
    if len(vertical_lines) < 2 or len(horizontal_lines) < 2:
        print("Could not detect a proper bounding box.")
        return
    
    x_min, x_max = vertical_lines[0], vertical_lines[-1]
    y_min, y_max = horizontal_lines[0], horizontal_lines[-1]
    
    box_width = x_max - x_min
    box_height = y_max - y_min
    
    print("\n" + "="*40)
    print("      FOUND EXACT COORDINATES")
    print("="*40)
    print(f"X = {x_min}")
    print(f"Y = {y_min}")
    print(f"WIDTH = {box_width}")
    print(f"HEIGHT = {box_height}")
    
    internal_splits = vertical_lines[1:-1]
    
    if len(internal_splits) == 2:
        print("\nFound 2 internal vertical splits! Perfect for 3 digits.")
        split_offsets = [s - x_min for s in internal_splits]
        
        w1 = split_offsets[0]
        w2 = split_offsets[1] - split_offsets[0]
        w3 = box_width - split_offsets[1]
        
        print(f"Digit 1 Width: {w1}")
        print(f"Digit 2 Width: {w2}")
        print(f"Digit 3 Width: {w3}")
    elif len(internal_splits) > 0:
        print(f"\nFound {len(internal_splits)} internal vertical lines: {internal_splits}")
        
    print("="*40)
    print("You can copy these values into capture_dataset.py!")

if __name__ == '__main__':
    main()
