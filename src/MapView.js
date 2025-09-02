// src/MapView.js
import React, { useEffect, useState } from "react";
import Plot from "react-plotly.js";
import Papa from "papaparse";
import * as turf from "@turf/turf";

function calcDistance(lat1, lon1, lat2, lon2) {
  return turf.distance([lon1, lat1], [lon2, lat2], { units: "miles" });
}

function colorUpdateDistance(data, lat, lon, dist) {
  return data.map(row => {
    const d = calcDistance(lat, lon, row.Latitude, row.Longitude);
    let color = "red";
    if (d < dist) color = "blue";
    if (row["WR Doc ID"] === "User defined") color = "green";
    return { ...row, Color: color };
  });
}

function colorUpdateNearest(data, lat, lon) {
  let minDist = Infinity;
  let nearestIndex = -1;

  const updated = data.map((row, i) => {
    const d = calcDistance(lat, lon, row.Latitude, row.Longitude);
    if (d < minDist && row["WR Doc ID"] !== "User defined") {
      minDist = d;
      nearestIndex = i;
    }
    return { ...row, Color: "red" };
  });

  if (nearestIndex !== -1) {
    updated[nearestIndex].Color = "blue";
  }
  return updated.map(row =>
    row["WR Doc ID"] === "User defined" ? { ...row, Color: "green" } : row
  );
}

function updateUserDefinedPoint(data, lat, lon) {
  return data.map(row =>
    row["WR Doc ID"] === "User defined"
      ? { ...row, Latitude: lat, Longitude: lon }
      : row
  );
}

function colorUpdateQuantity(data, lat, lon, targetQuantity) {
  // compute distances
  const withDist = data.map(row => ({
    ...row,
    dist: calcDistance(lat, lon, row.Latitude, row.Longitude),
    Color: "red",
  }));

  // ignore user-defined point for quantity
  const sorted = [...withDist].sort((a, b) => a.dist - b.dist);
  let sum = 0;
  let cutoff = Infinity;

  for (let i = 0; i < sorted.length; i++) {
    sum += sorted[i]["Water Quantity"] || 0;
    if (sum >= targetQuantity) {
      cutoff = sorted[i].dist;
      break;
    }
  }

  return withDist.map(row => {
    let color = "red";
    if (row.dist <= cutoff && row["Water Quantity"] > 0) {
      color = "blue";
    }
    if (row["WR Doc ID"] === "User defined") {
      color = "green";
    }
    return { ...row, Color: color };
  });
}

export default function MapView() {
  const [data, setData] = useState([]);
  const [mode, setMode] = useState("Distance");
  const [lat, setLat] = useState(48);
  const [lon, setLon] = useState(-120);
  const [distQ, setDistQ] = useState(0);

  useEffect(() => {
    Papa.parse("/waterrightstest2.csv", {
      download: true,
      header: true,
      dynamicTyping: true,
      complete: (results) => {
        // filter out empty rows
        setData(results.data.filter(row => row.Latitude && row.Longitude));
      },
    });
  }, []);

  // Apply selected mode
    let updatedData = updateUserDefinedPoint(data, lat, lon);

    // Then apply the selected mode
    let coloredData = updatedData;
    if (mode === "Distance") {
      coloredData = colorUpdateDistance(updatedData, lat, lon, distQ);
    } else if (mode === "Nearest") {
      coloredData = colorUpdateNearest(updatedData, lat, lon);
    } else if (mode === "Quantity") {
      coloredData = colorUpdateQuantity(updatedData, lat, lon, distQ);
    }

  return (
    <div style={{ padding: "20px" }}>
      <h1 style={{ textAlign: "center" }}>Washington Water Banking Data</h1>

      {/* Radio buttons */}
      <div>
        <label>
          <input
            type="radio"
            value="Distance"
            checked={mode === "Distance"}
            onChange={(e) => setMode(e.target.value)}
          />
          Set Desired Distance
        </label>
        <label>
          <input
            type="radio"
            value="Nearest"
            checked={mode === "Nearest"}
            onChange={(e) => setMode(e.target.value)}
          />
          Highlight Nearest Point
        </label>
        <label>
          <input
            type="radio"
            value="Quantity"
            checked={mode === "Quantity"}
            onChange={(e) => setMode(e.target.value)}
          />
          Set Desired Water Quantity
        </label>
      </div>

      {/* Inputs */}
      <div style={{ marginTop: "10px" }}>
      <div style={{ marginBottom: "8px" }}>
        <label style={{ marginRight: "8px" }}>
          Latitude:
          <input
            type="number"
            value={lat}
            onChange={(e) => setLat(parseFloat(e.target.value))}
            placeholder="Latitude"
            style={{ marginLeft: "5px" }}
          />
        </label>
      </div>

      <div style={{ marginBottom: "8px" }}>
        <label style={{ marginRight: "8px" }}>
          Longitude:
          <input
            type="number"
            value={lon}
            onChange={(e) => setLon(parseFloat(e.target.value))}
            placeholder="Longitude"
            style={{ marginLeft: "5px" }}
          />
        </label>
      </div>

      <div style={{ marginBottom: "8px" }}>
        <label style={{ marginRight: "8px" }}>
          {mode === "Quantity" ? "Desired Water Quantity:" : "Desired Distance:"}
          <input
            type="number"
            value={distQ}
            onChange={(e) => setDistQ(parseFloat(e.target.value))}
            placeholder={mode === "Quantity" ? "Water Quantity" : "Distance"}
            style={{ marginLeft: "5px" }}
          />
        </label>
      </div>

      {/* Reset Button */}
      <button
        onClick={() => {
          setLat(48);
          setLon(-120);
          setDistQ(0);
          setMode("Distance");
        }}
        style={{
          padding: "6px 12px",
          marginTop: "10px",
          backgroundColor: "#4CAF50",
          color: "white",
          border: "none",
          borderRadius: "4px",
          cursor: "pointer"
        }}
      >
        Reset to Defaults
      </button>
    </div>
      {/* Map */}
      {coloredData.length > 0 && (
        <Plot
          data={[
            {
              type: "scattermapbox",
              lat: coloredData.map(row => row.Latitude),
              lon: coloredData.map(row => row.Longitude),
              text: coloredData.map(row => `WR Doc ID: ${row["WR Doc ID"]}`),
              mode: "markers",
              marker: {
                size: 10,
                color: coloredData.map(row => row.Color || "red"),
              },
            },
          ]}
          layout={{
            autosize: true,
            mapbox: {
              style: "open-street-map",
              center: { lat: lat, lon: lon },
              zoom: 6,
            },
            margin: { r: 0, t: 0, l: 0, b: 0 },
            height: 800,
          }}
        />
      )}
    </div>
  );
}