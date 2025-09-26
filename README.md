# 📍 Simple Friend Tracker

A simple real-time location tracking app where you and your friends can track each other's locations easily.

## 🚀 Features

- **Real-time Location Sharing**: Share your location with friends in real-time
- **Simple Friend System**: Easy friend connection using codes
- **Live User Counter**: See how many users are online and sharing location
- **Clean Interface**: Simple, user-friendly design
- **Mobile Friendly**: Works on both desktop and mobile devices
- **Geofencing Alerts**: Create virtual boundaries and get notified when you enter or exit them
- **Route Tracking**: See movement paths as blue lines on the map (like Uber)
- **Worldwide Tracking**: Track users anywhere in the world with global view options

## 🛠️ How to Use

### 1. Start the App

```bash
npm start
```

The app will run on `http://localhost:8083` (or next available port)

### 2. Add Your Name

- Enter your name in the input field in the top controls
- Click the "Save Name" button to save (stored locally)

### 3. Share Your Location

- Click "Share Location" to start sharing your location
- Allow location access when prompted by your browser
- Your location will be visible to all users on the map

### 4. Add Friends

**To get a friend code:**

- Click "Get Friend Code"
- Share the 6-character code with your friend
- The code expires in 5 minutes

**To add a friend:**

- Click "Add Friend"
- Enter your friend's 6-character code
- You'll be connected as friends!

### 5. View Friends

- Your friends will appear in the "My Friends" panel
- Green dot = Online, Gray dot = Offline
- Friends sharing location will show on the map
- Movement paths are shown as blue lines (like Uber)

### 6. Create Geofences

- Scroll down to the "Geofencing Alerts" section
- Enter a name for your geofence
- Set the radius in meters (100-10000)
- Click "Create Geofence"
- You'll get notified when you enter or exit the geofence

### 7. Worldwide Tracking

- Use "World View" button to see all users on a global map
- Enable/disable clustering to group nearby users
- Track users across continents and countries

### 8. Enhanced Route Tracking

- As users move, their paths are shown as blue lines on the map
- When a user stays in the same location for more than 10 seconds, a red marker appears showing the duration
- Path lines become thicker the longer a user stays in one place
- All tracking elements are automatically cleaned up when users disconnect

## 🎯 Key Features

### Real-time Tracking

- See all users sharing location on the map
- Live updates when friends move
- Click on markers to see user info
- Movement paths shown as blue lines (like Uber)

### Active Users Counter

- Header shows total online users
- Shows how many users are sharing location
- Updates in real-time

### Simple Friend System

- No complex registration needed
- Just share codes to connect
- Automatic friend status updates

### Route Tracking (Uber-like)

- As users move, their paths are shown as blue lines on the map
- Paths automatically update in real-time
- Route history is maintained for better visualization
- Enhanced with stay duration visualization - red markers show how long users have been stationary
- Similar to how Uber shows driver movement with additional context about 停留时间

### Worldwide Tracking

- Global map view to track users anywhere in the world
- World copy jumping for seamless navigation across the globe
- Clustering options to group nearby users
- Works across different continents and time zones

### Geofencing Alerts

- Create virtual boundaries anywhere on the map
- Get notified when you enter or exit geofences
- Perfect for reminders when approaching specific locations
- Geofences are saved locally on your device

## 🔧 Technical Details

- **Backend**: Node.js with Express and Socket.IO
- **Frontend**: Vanilla JavaScript with Leaflet maps
- **Real-time**: WebSocket connections for instant updates
- **Maps**: OpenStreetMap tiles
- **Geofencing**: Client-side geofence detection with visual boundaries
- **Route Tracking**: Real-time path visualization with Uber-like blue lines and stay duration markers
- **Worldwide Tracking**: Global map support with clustering capabilities

## 📱 Mobile Usage

The app works great on mobile devices:

- Touch-friendly interface
- Responsive design
- GPS location sharing
- Easy friend code sharing via messaging apps
- Geofencing works with mobile GPS for accurate boundary detection
- Route tracking works with mobile movement
- Worldwide tracking works on mobile browsers

## 🚨 Privacy Note

- Location data is only shared while the app is open
- No location history is stored permanently
- Friend codes expire after 5 minutes
- All data is temporary and not saved
- Geofences are stored locally on your device and not shared with others
- Route paths are only visible during the current session
- Worldwide tracking only shows current positions, no history

## 🎉 Quick Start Guide

1. **Open the app** in your browser
2. **Enter your name** and click the checkmark
3. **Click "Share Location"** and allow location access
4. **Get a friend code** and share it with your friend
5. **Your friend adds you** using your code
6. **See each other** on the map in real-time!
7. **Watch movement paths** appear as blue lines as users move
8. **See stay duration markers** when users remain stationary for extended periods
9. **Create geofences** to get location-based alerts
10. **Use World View** to track users globally

Enjoy tracking with your friends! 🗺️👥
