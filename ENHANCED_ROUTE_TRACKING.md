# Enhanced Route Tracking with Stay Duration Visualization

This document describes the enhanced route tracking feature that visualizes user movement paths and highlights when users stay in the same location for extended periods.

## Features

1. **Real-time Path Visualization**: As users move, their paths are displayed as blue lines on the map
2. **Stay Duration Markers**: When a user remains in the same location for more than 10 seconds, a red marker appears showing the duration
3. **Dynamic Line Thickness**: The path line becomes thicker as a user stays longer in the same location
4. **Automatic Cleanup**: Markers and paths are properly removed when users disconnect

## Implementation Details

### Data Structure

The feature uses the `userPaths` object to track each user's movement data:

```javascript
const userPaths = {}; // { userId: { polyline, lastLatLng, lastUpdate, stayMarker } }
```

Each user entry contains:

- `polyline`: The Leaflet polyline object representing the user's path
- `lastLatLng`: The last known location of the user
- `lastUpdate`: Timestamp of the last location update
- `stayMarker`: Marker showing stay duration (null if user is moving)

### Core Function

The `updateUserLocation` function handles all the tracking logic:

```javascript
function updateUserLocation(userId, lat, lng) {
  const newLatLng = L.latLng(lat, lng);

  if (!userPaths[userId]) {
    // Create new path for user
  } else {
    // Update existing path
    // Check if user is staying or moving
    // Update visualization accordingly
  }
}
```

### Visualization Logic

1. **Movement Detection**: The system compares the new location with the previous location using `newLatLng.equals(userData.lastLatLng)`

2. **Stay Visualization**:

   - Line thickness increases gradually while user stays in the same location
   - After 10 seconds, a red marker appears showing the stay duration
   - Duration updates in real-time as the user continues to stay

3. **Movement Visualization**:
   - New locations are added to the polyline
   - Stay markers are removed when the user moves
   - Line thickness resets to default

## Technical Considerations

1. **Performance**: The implementation limits the frequency of DOM updates by only creating markers after 10 seconds of inactivity
2. **Memory Management**: All markers and polylines are properly removed when users disconnect
3. **Visual Clarity**: The design uses contrasting colors (blue paths, red duration markers) for clear visualization
4. **Responsive Updates**: The UI updates in real-time as users move or stay in locations

## User Experience

Users will see:

- Blue lines tracing their movement path (similar to Uber's blue line)
- Red markers with duration counters when they remain stationary
- Smooth transitions as the visualization updates in real-time
- Clean removal of all tracking elements when users disconnect

This feature enhances the basic route tracking by providing additional context about user behavior, making it easier to understand not just where users have been, but how they've moved through space and time.
