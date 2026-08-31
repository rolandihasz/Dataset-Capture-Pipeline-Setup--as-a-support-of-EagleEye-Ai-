import torch
import torch.nn as nn
import torch.optim as optim
from torchvision import datasets, transforms
from torch.utils.data import DataLoader

# 1. Hardware Detection
device = torch.device("cuda" if torch.cuda.is_available() else "mps" if torch.backends.mps.is_available() else "cpu")
print(f"Training on: {device}")

# 2. Prepare the Data (Grayscale, Resize, and Tensor Conversion)
transform = transforms.Compose([
    transforms.Grayscale(num_output_channels=1), # Ignores crazy game colors
    transforms.Resize((28, 28)),                 # Standardizes image size
    transforms.ToTensor(),
    transforms.Normalize((0.5,), (0.5,))
])

# Load datasets using your folder structure
train_dataset = datasets.ImageFolder(root='dataset/train', transform=transform)
val_dataset = datasets.ImageFolder(root='dataset/val', transform=transform)

train_loader = DataLoader(train_dataset, batch_size=32, shuffle=True)
val_loader = DataLoader(val_dataset, batch_size=32, shuffle=False)

# 3. Build the Convolutional Neural Network (CNN)
class EagleEyeNet(nn.Module):
    def __init__(self):
        super(EagleEyeNet, self).__init__()
        self.conv1 = nn.Conv2d(1, 16, kernel_size=3, padding=1)
        self.conv2 = nn.Conv2d(16, 32, kernel_size=3, padding=1)
        self.pool = nn.MaxPool2d(2, 2)
        self.fc1 = nn.Linear(32 * 7 * 7, 128)
        self.fc2 = nn.Linear(128, 10) # 10 outputs for digits 0-9

    def forward(self, x):
        x = self.pool(torch.relu(self.conv1(x)))
        x = self.pool(torch.relu(self.conv2(x)))
        x = x.view(-1, 32 * 7 * 7) # Flatten
        x = torch.relu(self.fc1(x))
        x = self.fc2(x)
        return x

model = EagleEyeNet().to(device)

# 4. Training Loop setup
criterion = nn.CrossEntropyLoss()
optimizer = optim.Adam(model.parameters(), lr=0.001)

# Train for 5 iterations (epochs)
epochs = 5
for epoch in range(epochs):
    model.train()
    running_loss = 0.0
    for images, labels in train_loader:
        images, labels = images.to(device), labels.to(device)
        
        optimizer.zero_grad()
        outputs = model(images)
        loss = criterion(outputs, labels)
        loss.backward()
        optimizer.step()
        running_loss += loss.item()
        
    print(f"Epoch {epoch+1}/{epochs} - Loss: {running_loss/len(train_loader):.4f}")

# 5. Save your new AI!
torch.save(model.state_dict(), "eagle_eye_model.pth")
print("Model saved successfully as eagle_eye_model.pth!")