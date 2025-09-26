const socket = io();

// DOM elements
const activeCountEl = document.getElementById("active-count");
const distanceDisplayEl = document.getElementById("distance-display");
const connectionStatusEl = document.getElementById("connection-status");
const locationToggleBtn = document.getElementById("location-toggle");
const locationIconEl = document.getElementById("location-icon");
const locationTextEl = document.getElementById("location-text");
const coordinatesEl = document.getElementById("coordinates");
const lastUpdateEl = document.getElementById("last-update");
const footerAccuracyEl = document.getElementById("footer-accuracy");
const displayNameInput = document.getElementById("display-name");
const saveNameBtn = document.getElementById("save-name-btn");
const usersListEl = document.getElementById("users-list");
const nameSavedIndicatorEl = document.getElementById("name-saved-indicator");
const trackingBannerEl = document.getElementById("tracking-banner");
const trackingTextEl = document.getElementById("tracking-text");
const stopTrackingBtn = document.getElementById("stop-tracking-btn");
const pairModeToggle = document.getElementById("pair-mode-toggle");
const clearPairBtn = document.getElementById("clear-pair-btn");
const followPairToggle = document.getElementById("follow-pair-toggle");
const pairStatsEl = document.getElementById("pair-stats");
const showMyCodeBtn = document.getElementById("show-my-code");
const myCodeEl = document.getElementById("my-code");
const friendCodeInput = document.getElementById("friend-code-input");
const addFriendBtn = document.getElementById("add-friend-btn");

// Geofencing elements
const geofenceNameInput = document.getElementById("geofence-name");
const geofenceRadiusInput = document.getElementById("geofence-radius");
const createGeofenceBtn = document.getElementById("create-geofence");
const geofenceListEl = document.getElementById("geofence-list");

// World tracking elements
const worldViewToggle = document.getElementById("world-view-toggle");
const clusterToggle = document.getElementById("cluster-toggle");

// State variables
let watchId = null;
let isLocationEnabled = false;
let currentPosition = null;
let lastAccuracy = null;
let trackedUserId = null;
let trackedUserName = null;
let trackingLine = null;
let trackingDistanceMarkers = []; // Array to store distance markers
let pairSelection = [];
let pairLine = null;
let pairRouteLine = null;
let lastGeofenceAlertAt = 0;
let notificationId = 0;

// Route tracking variables
let userRoutes = {}; // Store routes for each user
let routeLines = {}; // Store route line objects for each user

// Enhanced route tracking with stay duration
const userPaths = {}; // { userId: { polyline, lastLatLng, lastUpdate, stayMarker } }

// World tracking variables
let isWorldView = false;
let isClusteringEnabled = true;
let userClusters = null;
let previousZoomLevel = 6;

// Geofencing state variables
let geofences = [];
let geofenceCircles = {};
let activeGeofenceAlerts = new Set();

// Initialize map with better zoom controls
const map = L.map("map", {
  center: [20.5937, 78.9629], // Default to India center
  zoom: 3, // Start with world view zoom
  zoomControl: true,
  scrollWheelZoom: true,
  doubleClickZoom: true,
  touchZoom: true,
  zoomSnap: 0.5,
  zoomDelta: 1,
  wheelPxPerZoomLevel: 60,
  bounceAtZoomLimits: false,
  worldCopyJump: true, // Enable world copy jumping for better global experience
});

// Add zoom control to top-right
map.zoomControl.setPosition("topright");

// Use a world map layer that works well at all zoom levels
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: "© OpenStreetMap contributors | Real-time Tracker",
  maxZoom: 19,
  minZoom: 2,
  tileSize: 256,
  zoomOffset: 0,
  noWrap: false, // Allow wrapping around the world
}).addTo(map);

const markers = {};

// Socket connection events
socket.on("connect", () => {
  updateConnectionStatus("connected", "Connected");
  console.log("Connected to server");
  showNotification(
    "Connected",
    "Successfully connected to the server",
    "success"
  );
  // Auto set name from localStorage if exists
  const savedName = localStorage.getItem("displayName");
  if (savedName) {
    displayNameInput.value = savedName;
    socket.emit("set-name", savedName);
    hideSaveButtonShowIndicator();
  }
  socket.emit("request-my-code");
});

socket.on("disconnect", () => {
  updateConnectionStatus("disconnected", "Disconnected");
  console.log("Disconnected from server");
  showNotification("Disconnected", "Lost connection to the server", "warning");
});

socket.on("connect_error", () => {
  updateConnectionStatus("disconnected", "Connection Error");
  showNotification(
    "Connection Error",
    "Failed to connect to the server",
    "error"
  );
});

// Geofence events from server
socket.on("geofence-created", (data) => {
  // In a more advanced implementation, we might show other users' geofences
  console.log("Geofence created by user:", data);
});

socket.on("geofence-deleted", (data) => {
  // In a more advanced implementation, we might remove other users' geofences
  console.log("Geofence deleted by user:", data);
});

// Location tracking functions
function startLocationTracking() {
  if (!navigator.geolocation) {
    alert("Geolocation is not supported by this browser.");
    return;
  }

  const options = {
    enableHighAccuracy: true,
    timeout: 10000,
    maximumAge: 0,
  };

  // Get initial position
  navigator.geolocation.getCurrentPosition(
    (position) => {
      handleLocationUpdate(position);
    },
    (error) => {
      handleLocationError(error);
    },
    options
  );

  // Start watching position
  watchId = navigator.geolocation.watchPosition(
    (position) => {
      handleLocationUpdate(position);
    },
    (error) => {
      handleLocationError(error);
    },
    options
  );

  isLocationEnabled = true;
  updateLocationButton();
}

function stopLocationTracking() {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
    watchId = null;
  }
  isLocationEnabled = false;
  updateLocationButton();
  updateDistanceDisplay("--");
  updateCoordinates("--", "--");
  updateLastUpdate("--");
}

function handleLocationUpdate(position) {
  const { latitude, longitude, accuracy } = position.coords;

  currentPosition = { latitude, longitude, accuracy };
  lastAccuracy = accuracy;

  // Send location to server
  socket.emit("send-location", {
    latitude,
    longitude,
    accuracy,
  });

  // Update UI
  footerAccuracyEl.textContent = Math.round(accuracy);
  updateCoordinates(latitude.toFixed(6), longitude.toFixed(6));
  updateLastUpdate(new Date().toLocaleTimeString());
  reverseGeocode(latitude, longitude);

  // Calculate and display distance to tracked friend
  calculateDistanceToTrackedFriend();

  // Check geofence alerts
  checkGeofenceAlerts();

  console.log(
    `Location updated: ${latitude}, ${longitude} (±${Math.round(accuracy)}m)`
  );
}

function handleLocationError(error) {
  console.error("Location error:", error);
  let errorMessage = "Location Error";

  switch (error.code) {
    case error.PERMISSION_DENIED:
      errorMessage = "Location access denied";
      showNotification(
        "Location Error",
        "Please allow location access to use the tracker.",
        "error"
      );
      break;
    case error.POSITION_UNAVAILABLE:
      errorMessage = "Location unavailable";
      showNotification(
        "Location Error",
        "Location services are currently unavailable.",
        "error"
      );
      break;
    case error.TIMEOUT:
      errorMessage = "Location timeout";
      showNotification(
        "Location Error",
        "Location request timed out. Please try again.",
        "error"
      );
      break;
  }

  updateConnectionStatus("disconnected", errorMessage);
  stopLocationTracking();
}

// UI update functions
function updateConnectionStatus(status, text) {
  connectionStatusEl.className = `stat-value ${status}`;
  connectionStatusEl.textContent = text;
}

function showNotification(title, message, type = "info") {
  const container = document.getElementById("notification-container");
  if (!container) return;

  const id = ++notificationId;
  const notification = document.createElement("div");
  notification.className = `notification ${type}`;
  notification.id = `notification-${id}`;

  const icons = {
    success: "✅",
    error: "❌",
    warning: "⚠️",
    info: "ℹ️",
  };

  notification.innerHTML = `
    <div class="notification-icon">${icons[type] || icons.info}</div>
    <div class="notification-content">
      <div class="notification-title">${title}</div>
      <div class="notification-message">${message}</div>
    </div>
    <button class="notification-close">&times;</button>
  `;

  container.appendChild(notification);

  // Trigger animation
  setTimeout(() => {
    notification.classList.add("show");
  }, 10);

  // Auto remove after 5 seconds
  setTimeout(() => {
    if (notification.parentNode) {
      notification.classList.remove("show");
      setTimeout(() => {
        if (notification.parentNode) {
          notification.remove();
        }
      }, 300);
    }
  }, 5000);

  // Close button
  const closeBtn = notification.querySelector(".notification-close");
  closeBtn.addEventListener("click", () => {
    notification.classList.remove("show");
    setTimeout(() => {
      if (notification.parentNode) {
        notification.remove();
      }
    }, 300);
  });
}

function updateLocationButton() {
  if (isLocationEnabled) {
    locationToggleBtn.classList.add("disabled");
    locationIconEl.textContent = "⏹️";
    locationTextEl.textContent = "Stop Tracking";
  } else {
    locationToggleBtn.classList.remove("disabled");
    locationIconEl.textContent = "📍";
    locationTextEl.textContent = "Start Tracking";
  }
}

function updateDistanceDisplay(distance) {
  if (distance === "--" || distance === null || distance === undefined) {
    distanceDisplayEl.textContent = "--";
    return;
  }

  const distanceText =
    distance >= 1000
      ? `${(distance / 1000).toFixed(2)} km`
      : `${Math.round(distance)} m`;

  distanceDisplayEl.textContent = distanceText;
}

function calculateDistanceToTrackedFriend() {
  if (!trackedUserId || !currentPosition || !markers[trackedUserId]) {
    updateDistanceDisplay("--");
    return null;
  }

  const friendLatLng = markers[trackedUserId].getLatLng();
  const myLatLng = L.latLng(
    currentPosition.latitude,
    currentPosition.longitude
  );

  if (!friendLatLng || !myLatLng) {
    updateDistanceDisplay("--");
    return null;
  }

  const distance = myLatLng.distanceTo(friendLatLng);
  updateDistanceDisplay(distance);
  return distance;
}

function updateCoordinates(lat, lng) {
  coordinatesEl.textContent = `Lat: ${lat}, Lng: ${lng}`;
}

function updateLastUpdate(time) {
  lastUpdateEl.textContent = `Last update: ${time}`;
}

function createDistanceMarkers(startLatLng, endLatLng, totalDistance) {
  // Clear existing distance markers
  trackingDistanceMarkers.forEach((marker) => {
    map.removeLayer(marker);
  });
  trackingDistanceMarkers = [];

  // Don't show markers for very short distances
  if (totalDistance < 500) return;

  // Calculate number of markers based on distance
  let markerInterval;
  if (totalDistance < 2000)
    markerInterval = 500; // Every 500m for short distances
  else if (totalDistance < 10000)
    markerInterval = 1000; // Every 1km for medium distances
  else if (totalDistance < 50000)
    markerInterval = 5000; // Every 5km for long distances
  else markerInterval = 10000; // Every 10km for very long distances

  const numMarkers = Math.floor(totalDistance / markerInterval);

  for (let i = 1; i <= numMarkers; i++) {
    const ratio = (i * markerInterval) / totalDistance;

    // Calculate intermediate point along the line
    const lat = startLatLng.lat + (endLatLng.lat - startLatLng.lat) * ratio;
    const lng = startLatLng.lng + (endLatLng.lng - startLatLng.lng) * ratio;

    // Format distance text
    const distance = i * markerInterval;
    const distanceText =
      distance >= 1000 ? `${(distance / 1000).toFixed(1)} km` : `${distance} m`;

    // Create custom distance marker
    const markerIcon = L.divIcon({
      className: "distance-marker",
      html: `<div class="distance-label">${distanceText}</div>`,
      iconSize: [60, 20],
      iconAnchor: [30, 10],
    });

    const marker = L.marker([lat, lng], { icon: markerIcon }).addTo(map);
    trackingDistanceMarkers.push(marker);
  }
}

function clearDistanceMarkers() {
  trackingDistanceMarkers.forEach((marker) => {
    map.removeLayer(marker);
  });
  trackingDistanceMarkers = [];
}

function centerMapOnBothUsers(friendUserId) {
  // Check if we have current position and friend's marker
  if (!currentPosition || !markers[friendUserId] || !markers[socket.id]) {
    console.log("Cannot center map: missing position data");
    return;
  }

  try {
    const myLatLng = L.latLng(
      currentPosition.latitude,
      currentPosition.longitude
    );
    const friendLatLng = markers[friendUserId].getLatLng();

    // Validate coordinates
    if (!myLatLng || !friendLatLng || !myLatLng.lat || !friendLatLng.lat) {
      console.error("Invalid coordinates for map centering");
      return;
    }

    const points = [myLatLng, friendLatLng];
    const bounds = L.latLngBounds(points);

    // Calculate distance to determine appropriate zoom level
    const distance = myLatLng.distanceTo(friendLatLng);
    let maxZoom = 16;

    if (distance < 100) maxZoom = 18; // Very close - street level
    else if (distance < 1000) maxZoom = 16; // Close - neighborhood level
    else if (distance < 5000) maxZoom = 14; // Medium - city level
    else if (distance < 50000) maxZoom = 12; // Far - regional level
    else maxZoom = 10; // Very far - country level

    // Fit bounds with appropriate padding and zoom
    map.fitBounds(bounds, {
      padding: [50, 50],
      maxZoom: maxZoom,
      animate: true,
      duration: 1.5,
    });

    showNotification(
      "Map Centered",
      `Showing both you and ${trackedUserName} on the map`,
      "info"
    );

    console.log(
      `Map centered on both users, distance: ${(distance / 1000).toFixed(2)}km`
    );
  } catch (error) {
    console.error("Error centering map on both users:", error);
  }
}

// World tracking functions
function toggleWorldView() {
  isWorldView = !isWorldView;

  if (isWorldView) {
    // Zoom out to world view
    map.setView([20.5937, 0], 2, {
      animate: true,
      duration: 1.5,
    });
    if (worldViewToggle) {
      worldViewToggle.innerHTML =
        '<i class="fas fa-globe-americas"></i> Regional View';
      worldViewToggle.classList.add("active");
    }
    showNotification("World View", "Switched to world view", "info");
  } else {
    // Zoom back to a more detailed view
    if (currentPosition) {
      map.setView([currentPosition.latitude, currentPosition.longitude], 10, {
        animate: true,
        duration: 1.5,
      });
    } else {
      map.setView([20.5937, 78.9629], 6, {
        animate: true,
        duration: 1.5,
      });
    }
    if (worldViewToggle) {
      worldViewToggle.innerHTML = '<i class="fas fa-globe"></i> World View';
      worldViewToggle.classList.remove("active");
    }
    showNotification("Regional View", "Switched to regional view", "info");
  }
}

function toggleClustering() {
  isClusteringEnabled = !isClusteringEnabled;

  if (clusterToggle) {
    if (isClusteringEnabled) {
      clusterToggle.innerHTML =
        '<i class="fas fa-compress-alt"></i> Disable Clustering';
      clusterToggle.classList.add("active");
      showNotification(
        "Clustering Enabled",
        "User markers will be clustered",
        "info"
      );
    } else {
      clusterToggle.innerHTML =
        '<i class="fas fa-expand-alt"></i> Enable Clustering';
      clusterToggle.classList.remove("active");
      showNotification(
        "Clustering Disabled",
        "User markers will not be clustered",
        "info"
      );
    }
  }

  // Refresh markers to apply clustering changes
  refreshAllMarkers();
}

function refreshAllMarkers() {
  // Clear all existing markers
  Object.values(markers).forEach((marker) => {
    map.removeLayer(marker);
  });

  // Re-add all users from connectedUsers
  socket.emit("request-all-users");
}

// Socket event listeners
socket.on("user-count-update", (count) => {
  activeCountEl.textContent = count;
  console.log(`Active users: ${count}`);
});

socket.on("current-users", (users) => {
  // Add existing users to map
  users.forEach((user) => {
    if (user.latitude && user.longitude && user.id !== socket.id) {
      addOrUpdateMarker(user.id, user.latitude, user.longitude, user.accuracy);
      // Initialize route tracking for existing users
      if (!userRoutes[user.id]) {
        userRoutes[user.id] = [{ lat: user.latitude, lng: user.longitude }];
      }
      // Update route line for existing users
      updateRouteLine(user.id);
    }
  });
});

// Function to update user location with enhanced tracking
function updateUserLocation(userId, lat, lng) {
  const newLatLng = L.latLng(lat, lng);

  if (!userPaths[userId]) {
    // Create a new polyline for the user
    const polyline = L.polyline([newLatLng], {
      color: "blue",
      weight: 4,
      opacity: 0.7,
    }).addTo(map);

    userPaths[userId] = {
      polyline,
      lastLatLng: newLatLng,
      lastUpdate: Date.now(),
      stayMarker: null,
    };
  } else {
    const userData = userPaths[userId];
    const timeNow = Date.now();
    const timeDiff = Math.floor((timeNow - userData.lastUpdate) / 1000); // in seconds

    // If user stayed in the same spot
    if (newLatLng.equals(userData.lastLatLng)) {
      // Make the line thicker to show they stayed
      userData.polyline.setStyle({
        weight: Math.min(10, userData.polyline.options.weight + 0.1),
      });

      // Show popup with stay duration if they've been stationary for more than 10 seconds
      if (timeDiff > 10 && !userData.stayMarker) {
        // Remove any existing stay marker
        if (userData.stayMarker) {
          map.removeLayer(userData.stayMarker);
        }

        // Create a new stay marker
        userData.stayMarker = L.marker(newLatLng, {
          icon: L.divIcon({
            className: "stay-duration-marker",
            html: `<div style="background: rgba(255, 0, 0, 0.7); color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: bold;">
                     ${timeDiff}s
                   </div>`,
            iconSize: [40, 20],
            iconAnchor: [20, 10],
          }),
        }).addTo(map);
      } else if (userData.stayMarker) {
        // Update existing stay marker with new duration
        userData.stayMarker.setLatLng(newLatLng);
        // Update the content with new duration
        userData.stayMarker.setIcon(
          L.divIcon({
            className: "stay-duration-marker",
            html: `<div style="background: rgba(255, 0, 0, 0.7); color: white; padding: 4px 8px; border-radius: 12px; font-size: 12px; font-weight: bold;">
                   ${timeDiff}s
                 </div>`,
            iconSize: [40, 20],
            iconAnchor: [20, 10],
          })
        );
      }
    } else {
      // If moved, add new point to polyline
      userData.polyline.addLatLng(newLatLng);

      // Remove stay marker if user moved
      if (userData.stayMarker) {
        map.removeLayer(userData.stayMarker);
        userData.stayMarker = null;
      }

      userData.lastLatLng = newLatLng;
      userData.lastUpdate = timeNow;

      // Reset line weight when user moves
      userData.polyline.setStyle({
        weight: 4,
      });
    }
  }
}

socket.on("receive-location", (data) => {
  const { id, latitude, longitude, accuracy } = data;

  // Update enhanced user location tracking
  updateUserLocation(id, latitude, longitude);

  // Update user routes for backward compatibility
  if (!userRoutes[id]) {
    userRoutes[id] = [];
  }

  // Add current position to user's route (limit to last 100 points to prevent memory issues)
  userRoutes[id].push({ lat: latitude, lng: longitude });
  if (userRoutes[id].length > 100) {
    userRoutes[id].shift(); // Remove oldest point
  }

  // Update or create route line for this user
  updateRouteLine(id);

  if (id === socket.id) {
    // Update own position on map with better zoom handling
    const currentZoom = map.getZoom();
    const targetZoom = currentZoom < 10 ? 16 : currentZoom;

    // Only auto-zoom if not in world view mode
    if (!isWorldView) {
      map.setView([latitude, longitude], targetZoom, {
        animate: true,
        duration: 0.5,
      });
    }
    addOrUpdateMarker(id, latitude, longitude, accuracy, true);
  } else {
    // Update other users' positions
    const wasNewMarker = !markers[id];
    addOrUpdateMarker(id, latitude, longitude, accuracy);

    // If this is our tracked friend, update distance display
    if (id === trackedUserId) {
      calculateDistanceToTrackedFriend();

      // If this is the first location update from tracked friend, center map
      if (wasNewMarker && currentPosition && !isWorldView) {
        setTimeout(() => {
          centerMapOnBothUsers(id);
        }, 500);
      }
    }
  }

  if (trackedUserId && (id === trackedUserId || id === socket.id)) {
    updateTrackingLine();
  }

  // Update world view if needed
  if (isWorldView) {
    updateWorldView();
  }
});

function updateWorldView() {
  // In world view, we might want to show additional information
  // like user density or connection lines between distant users
  console.log("World view updated");
}

socket.on("user-disconnect", (userId) => {
  if (markers[userId]) {
    map.removeLayer(markers[userId]);
    delete markers[userId];
    console.log(`User ${userId} disconnected and removed from map`);
  }

  // Clear route line for disconnected user
  clearRouteLine(userId);

  // Clear enhanced tracking for disconnected user
  if (userPaths[userId]) {
    if (userPaths[userId].polyline) {
      map.removeLayer(userPaths[userId].polyline);
    }
    if (userPaths[userId].stayMarker) {
      map.removeLayer(userPaths[userId].stayMarker);
    }
    delete userPaths[userId];
  }

  // If the disconnected user was being tracked, reset distance
  if (userId === trackedUserId) {
    updateDistanceDisplay("--");
  }
});

// Marker management
function addOrUpdateMarker(
  id,
  latitude,
  longitude,
  accuracy,
  isCurrentUser = false
) {
  const position = [latitude, longitude];

  if (markers[id]) {
    // Update existing marker
    markers[id].setLatLng(position);
    const popupContent = createPopupContent(id, accuracy, isCurrentUser);
    markers[id].setPopupContent(popupContent);
  } else {
    // Create new marker
    const markerIcon = createCustomIcon(isCurrentUser);
    markers[id] = L.marker(position, { icon: markerIcon })
      .addTo(map)
      .bindPopup(createPopupContent(id, accuracy, isCurrentUser));

    if (isCurrentUser) {
      markers[id].openPopup();
    }
  }
}

function createCustomIcon(isCurrentUser) {
  const color = isCurrentUser ? "#ff6b6b" : "#4CAF50";
  const className = isCurrentUser ? "current-user-marker" : "user-marker";

  return L.divIcon({
    className: `custom-marker ${className}`,
    html: `<div style="background: ${color}; width: 20px; height: 20px; border-radius: 50%; border: 3px solid white; box-shadow: 0 2px 10px rgba(0,0,0,0.3);"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function createPopupContent(id, accuracy, isCurrentUser) {
  const userType = isCurrentUser ? "You" : `User ${id.substring(0, 6)}`;
  const accuracyText = accuracy ? `±${Math.round(accuracy)}m` : "Unknown";

  return `
        <div style="text-align: center; font-size: 12px;">
            <strong>${userType}</strong><br>
            <span style="color: #666;">Accuracy: ${accuracyText}</span><br>
            <span style="color: #999; font-size: 10px;">${new Date().toLocaleTimeString()}</span>
        </div>
    `;
}

// Function to update route line for a user (existing implementation)
function updateRouteLine(userId) {
  // Only draw route lines for other users, not ourselves
  if (userId === socket.id) return;

  const route = userRoutes[userId];

  // Need at least 2 points to draw a line
  if (!route || route.length < 2) return;

  // Convert route data to the format expected by Leaflet polyline
  // From array of {lat, lng} objects to array of [lat, lng] arrays
  const latLngs = route.map((point) => [point.lat, point.lng]);

  // Create or update the route line
  if (!routeLines[userId]) {
    // Create new route line with Uber-like blue color
    routeLines[userId] = L.polyline(latLngs, {
      color: "#007BFF", // Uber blue color
      weight: 4,
      opacity: 0.8,
      smoothFactor: 1.0,
      lineCap: "round",
      lineJoin: "round",
    }).addTo(map);
  } else {
    // Update existing route line
    routeLines[userId].setLatLngs(latLngs);
  }
}

// Function to clear route line for a user
function clearRouteLine(userId) {
  if (routeLines[userId]) {
    map.removeLayer(routeLines[userId]);
    delete routeLines[userId];
  }
  if (userRoutes[userId]) {
    delete userRoutes[userId];
  }
}

// Event listeners
locationToggleBtn.addEventListener("click", () => {
  if (isLocationEnabled) {
    stopLocationTracking();
  } else {
    startLocationTracking();
  }
});

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  // Hide loading overlay
  const loadingOverlay = document.getElementById("loading-overlay");
  if (loadingOverlay) {
    setTimeout(() => {
      loadingOverlay.style.opacity = "0";
      setTimeout(() => {
        loadingOverlay.style.display = "none";
      }, 300);
    }, 1000);
  }

  updateLocationButton();
  updateDistanceDisplay("--");
  updateCoordinates("--", "--");
  updateLastUpdate("--");

  // Initialize geofencing
  initializeGeofencing();

  // Initialize world tracking controls
  if (worldViewToggle) {
    worldViewToggle.addEventListener("click", toggleWorldView);
  }

  if (clusterToggle) {
    clusterToggle.addEventListener("click", toggleClustering);
  }

  // Auto-start location tracking
  setTimeout(() => {
    if (!isLocationEnabled) {
      startLocationTracking();
    }
  }, 1000);
});

// Handle page visibility change
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && isLocationEnabled && !watchId) {
    startLocationTracking();
  }
});

// Cleanup on page unload
window.addEventListener("beforeunload", () => {
  if (watchId) {
    navigator.geolocation.clearWatch(watchId);
  }
});

// Add event listener for edit name button
document.addEventListener("click", (e) => {
  if (e.target.closest(".edit-name-btn")) {
    showSaveButtonHideIndicator();
    if (displayNameInput) {
      displayNameInput.focus();
    }
  }
});

// Add Enter key support for name input
if (displayNameInput) {
  displayNameInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      saveNameBtn.click();
    }
  });
}

// Update location info elements to work with new structure
function updateCoordinates(lat, lng) {
  if (coordinatesEl) {
    coordinatesEl.textContent = `${lat}, ${lng}`;
  }
}

function updateLastUpdate(time) {
  if (lastUpdateEl) {
    lastUpdateEl.textContent = time;
  }
}

// Add functionality to edit name after saving
function showSaveButtonHideIndicator() {
  if (saveNameBtn) saveNameBtn.style.display = "inline-flex";
  if (nameSavedIndicatorEl) nameSavedIndicatorEl.style.display = "none";
}

function hideSaveButtonShowIndicator() {
  if (saveNameBtn) saveNameBtn.style.display = "none";
  if (nameSavedIndicatorEl) {
    nameSavedIndicatorEl.style.display = "flex";
    // Add edit button functionality if not already added
    const editBtn = nameSavedIndicatorEl.querySelector(".edit-name-btn");
    if (editBtn) {
      editBtn.onclick = () => {
        showSaveButtonHideIndicator();
        if (displayNameInput) {
          displayNameInput.focus();
        }
      };
    }
  }
}

// Friend code UI
socket.on("user-code", (code) => {
  if (myCodeEl) {
    myCodeEl.textContent = code;
    // Don't hide the code here, let the button control visibility
  }
});

if (showMyCodeBtn && myCodeEl) {
  showMyCodeBtn.addEventListener("click", () => {
    // Always request the code when showing
    socket.emit("request-my-code");

    if (myCodeEl.style.display === "none" || myCodeEl.style.display === "") {
      myCodeEl.style.display = "inline-block";
      showMyCodeBtn.innerHTML = '<i class="fas fa-eye-slash"></i> Hide';
      showMyCodeBtn.classList.remove("secondary");
      showMyCodeBtn.classList.add("primary");
    } else {
      myCodeEl.style.display = "none";
      showMyCodeBtn.innerHTML = '<i class="fas fa-eye"></i> Show';
      showMyCodeBtn.classList.remove("primary");
      showMyCodeBtn.classList.add("secondary");
    }
  });
}

if (addFriendBtn && friendCodeInput) {
  addFriendBtn.addEventListener("click", () => {
    const code = (friendCodeInput.value || "").trim().toUpperCase();
    // Allow both 6-character codes and socket IDs for compatibility
    if (code.length < 6) {
      showNotification(
        "Invalid Code",
        "Please enter a valid code (at least 6 characters)",
        "error"
      );
      return;
    }
    socket.emit("add-friend-by-code", code);
    showNotification(
      "Adding Friend",
      `Attempting to add friend with code: ${code.substring(0, 10)}${
        code.length > 10 ? "..." : ""
      }`,
      "info"
    );
  });

  // Add Enter key support for friend code input
  friendCodeInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      addFriendBtn.click();
    }
  });
}

socket.on("friend-resolved", (payload) => {
  if (payload.error) {
    showNotification("Friend Error", payload.error, "error");
    return;
  }

  showNotification(
    "Friend Added",
    `Successfully added friend: ${payload.name}`,
    "success"
  );

  // Clear the friend code input
  if (friendCodeInput) {
    friendCodeInput.value = "";
  }

  // Start tracking the friend directly
  startTrackingUser(payload.userId, payload.name);

  // Auto-center map to show both users after a short delay
  setTimeout(() => {
    centerMapOnBothUsers(payload.userId);
  }, 1000);
});

async function reverseGeocode(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=jsonv2`;
    const res = await fetch(url, { headers: { "Accept-Language": "en" } });
    const json = await res.json();
    const address = json && (json.display_name || json.name);
    const myAddressEl = document.getElementById("my-address");
    if (address && myAddressEl) {
      myAddressEl.childNodes[0].nodeValue = `Address: ${address} `;
    }
  } catch (e) {
    // ignore
  }
}

const copyAddressBtn = document.getElementById("copy-address-btn");
if (copyAddressBtn) {
  copyAddressBtn.addEventListener("click", async () => {
    try {
      const myAddressEl = document.getElementById("my-address");
      const text = myAddressEl
        ? myAddressEl.textContent.replace("Copy", "").trim()
        : "";
      if (text) await navigator.clipboard.writeText(text);
      copyAddressBtn.textContent = "Copied";
      setTimeout(() => (copyAddressBtn.textContent = "Copy"), 1500);
    } catch (_) {}
  });
}

// Render users list
socket.on("user-list", (users) => {
  if (!Array.isArray(users)) return;
  usersListEl.innerHTML = "";

  // Sort users to show current user first
  const sortedUsers = [...users].sort((a, b) => {
    if (a.id === socket.id) return -1;
    if (b.id === socket.id) return 1;
    return 0;
  });

  sortedUsers.forEach((user) => {
    const li = document.createElement("li");
    const isYou = user.id === socket.id;
    li.className = "user-item" + (isYou ? " you" : " selectable");
    li.dataset.userId = user.id;
    li.dataset.userName = user.name || "Anonymous";
    li.innerHTML = `<span class="dot"></span><span class="name">${(
      user.name || "Anonymous"
    ).replace(/</g, "&lt;")}${isYou ? " (You)" : ""}</span>`;
    if (!isYou) {
      li.addEventListener("click", () => {
        if (pairModeToggle && pairModeToggle.checked) {
          togglePairSelection(user.id, user.name);
        } else {
          startTrackingUser(user.id, user.name);
        }
      });
    }
    usersListEl.appendChild(li);
  });
});

function togglePairSelection(userId, userName) {
  const idx = pairSelection.findIndex((s) => s.id === userId);
  if (idx >= 0) {
    pairSelection.splice(idx, 1);
  } else {
    if (pairSelection.length >= 2) pairSelection.shift();
    pairSelection.push({
      id: userId,
      name: userName || "User " + userId.substring(0, 6),
    });
  }
  renderPairSelection();
  updatePairLine();
}

function renderPairSelection() {
  const items = usersListEl.querySelectorAll(".user-item");
  items.forEach((el) => {
    const id = el.dataset.userId;
    if (pairSelection.some((s) => s.id === id)) {
      el.classList.add("selected");
    } else {
      el.classList.remove("selected");
    }
  });
}

function updatePairLine() {
  if (pairSelection.length !== 2) {
    // Clear existing lines if less than 2 users selected
    if (pairLine) {
      map.removeLayer(pairLine);
      pairLine = null;
    }
    if (pairRouteLine) {
      map.removeLayer(pairRouteLine);
      pairRouteLine = null;
    }
    return;
  }

  const [a, b] = pairSelection;
  const markerA = markers[a.id];
  const markerB = markers[b.id];

  if (!markerA || !markerB) {
    console.warn("One or both markers not found for pair line");
    return;
  }

  const latLngA = markerA.getLatLng();
  const latLngB = markerB.getLatLng();

  // Validate coordinates
  if (
    !latLngA ||
    !latLngB ||
    !latLngA.lat ||
    !latLngA.lng ||
    !latLngB.lat ||
    !latLngB.lng
  ) {
    console.error("Invalid coordinates for pair line");
    return;
  }

  const points = [latLngA, latLngB];

  // Update direct line
  if (!pairLine) {
    pairLine = L.polyline(points, {
      color: "#8e24aa",
      weight: 4,
      opacity: 0.85,
      dashArray: "6 6",
      smoothFactor: 1.0,
    }).addTo(map);
  } else {
    pairLine.setLatLngs(points);
  }

  // Fit camera if follow enabled
  if (followPairToggle && followPairToggle.checked) {
    try {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, {
        padding: [50, 50],
        maxZoom: 16,
        animate: true,
        duration: 1.0,
      });
    } catch (e) {
      console.error("Error fitting bounds:", e);
    }
  }

  // Update direct distance and fetch route/ETA
  const directMeters = latLngA.distanceTo(latLngB);
  updatePairStats({ directMeters });

  // Only fetch route if both points are valid
  if (directMeters > 0 && directMeters < 1000000) {
    // Reasonable distance check
    fetchAndDrawRoute(latLngA, latLngB);
  }

  // Geofence alert if within 100m (debounced to every 30s)
  if (directMeters <= 100 && Date.now() - lastGeofenceAlertAt > 30000) {
    lastGeofenceAlertAt = Date.now();
    showNotification(
      "Proximity Alert",
      `${a.name} and ${b.name} are within 100 meters of each other!`,
      "warning"
    );
  }
}

// Keep pair line updated as users move
socket.on("receive-location", (data) => {
  if (
    pairSelection.length === 2 &&
    (data.id === pairSelection[0].id || data.id === pairSelection[1].id)
  ) {
    updatePairLine();
  }
});

async function fetchAndDrawRoute(a, b) {
  try {
    // Validate coordinates
    if (!a || !b || !a.lat || !a.lng || !b.lat || !b.lng) {
      console.error("Invalid coordinates for routing");
      return;
    }

    // Use OSRM routing service with better error handling
    const url = `https://router.project-osrm.org/route/v1/driving/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson&alternatives=false`;

    const res = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "RealTimeTracker/1.0",
      },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}: ${res.statusText}`);
    }

    const json = await res.json();

    if (!json.routes || !json.routes[0] || !json.routes[0].geometry) {
      console.warn("No route found between points");
      // Show direct line instead of route
      updatePairStats({
        directMeters: a.distanceTo ? a.distanceTo(b) : null,
        routeMeters: null,
        etaSeconds: null,
      });
      return;
    }

    const route = json.routes[0];
    const coords = route.geometry.coordinates.map((c) => [c[1], c[0]]);

    // Validate coordinates
    if (!coords || coords.length < 2) {
      console.warn("Invalid route geometry");
      return;
    }

    if (!pairRouteLine) {
      pairRouteLine = L.polyline(coords, {
        color: "#ff9800",
        weight: 4,
        opacity: 0.9,
        smoothFactor: 1.0,
        noClip: false,
      }).addTo(map);
    } else {
      pairRouteLine.setLatLngs(coords);
    }

    // Update stats with route information
    updatePairStats({
      directMeters: null,
      routeMeters: route.distance,
      etaSeconds: route.duration,
    });

    console.log(
      `Route found: ${(route.distance / 1000).toFixed(2)}km, ${Math.round(
        route.duration / 60
      )}min`
    );
  } catch (e) {
    console.error("Routing error:", e.message);
    // Fallback to direct line if routing fails
    if (pairRouteLine) {
      map.removeLayer(pairRouteLine);
      pairRouteLine = null;
    }
    // Show only direct distance
    updatePairStats({
      directMeters: a.distanceTo ? a.distanceTo(b) : null,
      routeMeters: null,
      etaSeconds: null,
    });
  }
}

function updatePairStats({ directMeters, routeMeters, etaSeconds }) {
  if (!pairStatsEl) return;
  const parts = [];
  if (directMeters != null) {
    parts.push(
      `Direct: ${
        directMeters >= 1000
          ? (directMeters / 1000).toFixed(2) + " km"
          : Math.round(directMeters) + " m"
      }`
    );
  }
  if (routeMeters != null) {
    parts.push(`Route: ${(routeMeters / 1000).toFixed(2)} km`);
  }
  if (etaSeconds != null) {
    const mins = Math.round(etaSeconds / 60);
    parts.push(`ETA: ${mins} min`);
  }
  pairStatsEl.textContent = parts.length ? parts.join(" • ") : "--";
}

function clearPairSelection() {
  pairSelection = [];
  renderPairSelection();
  if (pairLine) {
    map.removeLayer(pairLine);
    pairLine = null;
  }
  if (pairRouteLine) {
    map.removeLayer(pairRouteLine);
    pairRouteLine = null;
  }
  updatePairStats({ directMeters: null, routeMeters: null, etaSeconds: null });

  // Reset follow toggle if it was enabled
  if (followPairToggle && followPairToggle.checked) {
    followPairToggle.checked = false;
  }
}

// Add event listener for clear pair button
if (clearPairBtn) clearPairBtn.addEventListener("click", clearPairSelection);

// This function was moved to line 455 to avoid duplication

function startTrackingUser(userId, userName) {
  trackedUserId = userId;
  trackedUserName = userName || "User " + userId.substring(0, 6);
  if (trackingBannerEl) {
    trackingBannerEl.style.display = "flex";
    trackingTextEl.textContent = `Tracking: ${trackedUserName} — Distance: calculating...`;
  }
  updateTrackingLine();

  // Update distance display immediately
  calculateDistanceToTrackedFriend();

  // Auto-center map to show both users if possible
  if (currentPosition && markers[userId]) {
    setTimeout(() => {
      centerMapOnBothUsers(userId);
    }, 500);
  }

  // Highlight the tracked user in the list
  const userItems = document.querySelectorAll(".user-item");
  userItems.forEach((item) => {
    if (item.dataset.userId === userId) {
      item.classList.add("selected");
    } else {
      item.classList.remove("selected");
    }
  });
}

function stopTracking() {
  trackedUserId = null;
  trackedUserName = null;
  if (trackingBannerEl) trackingBannerEl.style.display = "none";
  if (trackingLine) {
    map.removeLayer(trackingLine);
    trackingLine = null;
  }

  // Clear distance markers
  clearDistanceMarkers();

  // Reset distance display
  updateDistanceDisplay("--");

  // Remove selection highlight from all users
  const userItems = document.querySelectorAll(".user-item");
  userItems.forEach((item) => {
    item.classList.remove("selected");
  });
}

if (stopTrackingBtn) {
  stopTrackingBtn.addEventListener("click", stopTracking);
}

// Add event listeners for pair mode and follow toggles
if (pairModeToggle) {
  pairModeToggle.addEventListener("change", () => {
    // When pair mode is enabled/disabled, we might want to update the UI
    console.log("Pair mode toggled:", pairModeToggle.checked);
    if (!pairModeToggle.checked) {
      // Clear selection when pair mode is turned off
      clearPairSelection();
    }
  });
}

if (followPairToggle) {
  followPairToggle.addEventListener("change", () => {
    // When follow mode is enabled/disabled, update the pair line if needed
    if (pairSelection.length === 2) {
      updatePairLine();
    }
    console.log("Follow pair mode toggled:", followPairToggle.checked);

    // If follow is turned off, stop auto-centering
    if (!followPairToggle.checked && map) {
      map.stop();
    }
  });
}

function updateTrackingLine() {
  if (!trackedUserId || !currentPosition || !markers[trackedUserId]) {
    // Clear tracking line and distance markers if conditions not met
    if (trackingLine) {
      map.removeLayer(trackingLine);
      trackingLine = null;
    }
    clearDistanceMarkers();
    return;
  }

  const otherLatLng = markers[trackedUserId].getLatLng();
  const myLatLng = L.latLng(
    currentPosition.latitude,
    currentPosition.longitude
  );

  // Validate coordinates
  if (
    !otherLatLng ||
    !myLatLng ||
    !otherLatLng.lat ||
    !otherLatLng.lng ||
    !myLatLng.lat ||
    !myLatLng.lng
  ) {
    console.error("Invalid coordinates for tracking line");
    return;
  }

  const points = [myLatLng, otherLatLng];

  if (!trackingLine) {
    trackingLine = L.polyline(points, {
      color: "#1976D2",
      weight: 4,
      opacity: 0.85,
      smoothFactor: 1.0,
      dashArray: "10 5",
    }).addTo(map);
  } else {
    trackingLine.setLatLngs(points);
  }

  // Calculate and display distance
  const distanceMeters = myLatLng.distanceTo(otherLatLng);
  const distanceText =
    distanceMeters >= 1000
      ? `${(distanceMeters / 1000).toFixed(2)} km`
      : `${Math.round(distanceMeters)} m`;

  if (trackingTextEl) {
    trackingTextEl.textContent = `Tracking: ${trackedUserName} — Distance: ${distanceText}`;
  }

  // Add distance markers along the line
  createDistanceMarkers(myLatLng, otherLatLng, distanceMeters);

  // Auto-fit bounds to show both users if they're far apart
  if (distanceMeters > 5000) {
    // 5km threshold
    try {
      const bounds = L.latLngBounds(points);
      const currentBounds = map.getBounds();

      // Only adjust view if one of the points is outside current view
      if (
        !currentBounds.contains(myLatLng) ||
        !currentBounds.contains(otherLatLng)
      ) {
        map.fitBounds(bounds, {
          padding: [30, 30],
          maxZoom: 14,
          animate: true,
        });
      }
    } catch (e) {
      console.error("Error fitting tracking bounds:", e);
    }
  }
}

// Geofencing functions
function initializeGeofencing() {
  // Load geofences from localStorage if available
  const savedGeofences = localStorage.getItem("geofences");
  if (savedGeofences) {
    try {
      geofences = JSON.parse(savedGeofences);
      renderGeofenceList();
      updateGeofenceCircles();
    } catch (e) {
      console.error("Error loading geofences:", e);
      geofences = [];
    }
  }

  // Add event listeners
  if (createGeofenceBtn) {
    createGeofenceBtn.addEventListener("click", createGeofence);
  }

  // Add Enter key support for geofence inputs
  if (geofenceNameInput) {
    geofenceNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        createGeofence();
      }
    });
  }

  if (geofenceRadiusInput) {
    geofenceRadiusInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        createGeofence();
      }
    });
  }
}

function createGeofence() {
  const name = (geofenceNameInput.value || "").trim();
  const radius = parseInt(geofenceRadiusInput.value) || 500;

  if (!name) {
    showNotification(
      "Geofence Error",
      "Please enter a name for the geofence",
      "error"
    );
    return;
  }

  if (radius < 100 || radius > 10000) {
    showNotification(
      "Geofence Error",
      "Radius must be between 100 and 10,000 meters",
      "error"
    );
    return;
  }

  if (!currentPosition) {
    showNotification(
      "Geofence Error",
      "Current location not available",
      "error"
    );
    return;
  }

  const geofence = {
    id: Date.now().toString(),
    name: name,
    latitude: currentPosition.latitude,
    longitude: currentPosition.longitude,
    radius: radius,
    createdAt: new Date().toISOString(),
  };

  geofences.push(geofence);
  saveGeofences();
  renderGeofenceList();
  updateGeofenceCircles();

  // Send geofence to server
  socket.emit("create-geofence", geofence);

  // Clear inputs
  geofenceNameInput.value = "";
  geofenceRadiusInput.value = "500";

  showNotification(
    "Geofence Created",
    `Geofence "${name}" created successfully`,
    "success"
  );
}

function deleteGeofence(id) {
  geofences = geofences.filter((g) => g.id !== id);
  saveGeofences();
  renderGeofenceList();
  updateGeofenceCircles();

  // Notify server about geofence deletion
  socket.emit("delete-geofence", id);

  showNotification("Geofence Deleted", "Geofence removed successfully", "info");
}

function saveGeofences() {
  try {
    localStorage.setItem("geofences", JSON.stringify(geofences));
  } catch (e) {
    console.error("Error saving geofences:", e);
  }
}

function renderGeofenceList() {
  if (!geofenceListEl) return;

  if (geofences.length === 0) {
    geofenceListEl.innerHTML =
      '<li class="geofence-placeholder">No active geofences</li>';
    return;
  }

  geofenceListEl.innerHTML = "";
  geofences.forEach((geofence) => {
    const li = document.createElement("li");
    li.className = "geofence-item";
    li.innerHTML = `
      <div class="geofence-info">
        <div class="geofence-name">${geofence.name}</div>
        <div class="geofence-details">${geofence.radius}m radius</div>
      </div>
      <div class="geofence-actions">
        <button class="btn danger small delete-geofence" data-id="${geofence.id}">
          <i class="fas fa-trash"></i>
        </button>
      </div>
    `;
    geofenceListEl.appendChild(li);
  });

  // Add event listeners to delete buttons
  document.querySelectorAll(".delete-geofence").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      const id = e.target.closest(".delete-geofence").dataset.id;
      deleteGeofence(id);
    });
  });
}

function updateGeofenceCircles() {
  // Remove existing circles
  Object.values(geofenceCircles).forEach((circle) => {
    map.removeLayer(circle);
  });
  geofenceCircles = {};

  // Add circles for each geofence
  geofences.forEach((geofence) => {
    const circle = L.circle([geofence.latitude, geofence.longitude], {
      radius: geofence.radius,
      className: "geofence-circle",
      interactive: false,
    }).addTo(map);

    geofenceCircles[geofence.id] = circle;
  });
}

function checkGeofenceAlerts() {
  if (!currentPosition || geofences.length === 0) return;

  const currentLatLng = L.latLng(
    currentPosition.latitude,
    currentPosition.longitude
  );

  geofences.forEach((geofence) => {
    const geofenceLatLng = L.latLng(geofence.latitude, geofence.longitude);
    const distance = currentLatLng.distanceTo(geofenceLatLng);
    const isInside = distance <= geofence.radius;
    const alertKey = `${geofence.id}-${isInside ? "inside" : "outside"}`;

    // Check if we should trigger an alert
    if (!activeGeofenceAlerts.has(alertKey)) {
      activeGeofenceAlerts.add(alertKey);

      // Remove the opposite alert key
      const oppositeKey = `${geofence.id}-${isInside ? "outside" : "inside"}`;
      activeGeofenceAlerts.delete(oppositeKey);

      // Show notification
      const action = isInside ? "entered" : "exited";
      showNotification(
        "Geofence Alert",
        `You have ${action} the geofence "${geofence.name}"`,
        isInside ? "success" : "warning"
      );
    }
  });
}
