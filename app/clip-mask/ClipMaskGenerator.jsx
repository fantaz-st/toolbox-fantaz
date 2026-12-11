"use client";

import { useMemo, useState } from "react";
import { buildClipPath } from "../../lib/css-generators.js";
import classes from "./ClipMaskGenerator.module.css";

const shapePresets = {
  triangle: [
    { x: 50, y: 0 },
    { x: 100, y: 100 },
    { x: 0, y: 100 },
  ],
  diamond: [
    { x: 50, y: 0 },
    { x: 100, y: 50 },
    { x: 50, y: 100 },
    { x: 0, y: 50 },
  ],
  pentagon: [
    { x: 50, y: 0 },
    { x: 100, y: 38 },
    { x: 81, y: 100 },
    { x: 19, y: 100 },
    { x: 0, y: 38 },
  ],
  hexagon: [
    { x: 25, y: 0 },
    { x: 75, y: 0 },
    { x: 100, y: 50 },
    { x: 75, y: 100 },
    { x: 25, y: 100 },
    { x: 0, y: 50 },
  ],
  chevron: [
    { x: 0, y: 0 },
    { x: 72, y: 0 },
    { x: 100, y: 50 },
    { x: 72, y: 100 },
    { x: 0, y: 100 },
    { x: 28, y: 50 },
  ],
  star: Array.from({ length: 10 }, (_, index) => {
    const angle = (Math.PI * index) / 5 - Math.PI / 2;
    const radius = index % 2 === 0 ? 50 : 22;
    return {
      x: Math.round(50 + Math.cos(angle) * radius),
      y: Math.round(50 + Math.sin(angle) * radius),
    };
  }),
};

const shapeOptions = [
  { id: "triangle", label: "Triangle" },
  { id: "diamond", label: "Diamond" },
  { id: "pentagon", label: "Pentagon" },
  { id: "hexagon", label: "Hexagon" },
  { id: "chevron", label: "Chevron" },
  { id: "star", label: "Star" },
  { id: "circle", label: "Circle" },
  { id: "ellipse", label: "Ellipse" },
  { id: "inset", label: "Rounded inset" },
  { id: "custom", label: "Custom polygon" },
];

export default function ClipMaskGenerator() {
  const [selectedShape, setSelectedShape] = useState("triangle");
  const [points, setPoints] = useState(shapePresets.triangle);
  const [size, setSize] = useState(45);
  const [copyMessage, setCopyMessage] = useState("");

  const clipPath = useMemo(() => {
    if (selectedShape === "circle" || selectedShape === "ellipse" || selectedShape === "inset") {
      return buildClipPath({ shape: selectedShape, size });
    }
    return buildClipPath({ shape: "polygon", points });
  }, [points, selectedShape, size]);
  const snippet = `.shape {
  -webkit-clip-path: ${clipPath};
  clip-path: ${clipPath};
}`;

  function chooseShape(shape) {
    setSelectedShape(shape);
    if (shapePresets[shape]) setPoints(shapePresets[shape]);
    if (shape === "circle" || shape === "ellipse") setSize(45);
    if (shape === "inset") setSize(80);
  }

  function updatePoint(index, axis, value) {
    const coordinate = Math.min(100, Math.max(0, Number(value)));
    setPoints((current) =>
      current.map((point, pointIndex) =>
        pointIndex === index ? { ...point, [axis]: coordinate } : point,
      ),
    );
    if (selectedShape !== "custom") setSelectedShape("custom");
  }

  function addPoint() {
    if (points.length >= 20) return;
    setPoints((current) => [...current, { x: 50, y: 50 }]);
    setSelectedShape("custom");
  }

  function removePoint(index) {
    if (points.length <= 3) return;
    setPoints((current) => current.filter((_, pointIndex) => pointIndex !== index));
    setSelectedShape("custom");
  }

  async function copyCss() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopyMessage("CSS copied to clipboard.");
    } catch {
      setCopyMessage("Clipboard access failed. Select and copy the CSS above.");
    }
  }

  return (
    <div className={classes.root}>
      <section className={classes.settings} aria-label="Clip-path settings">
        <h2>Choose a shape</h2>
        <div className={classes.shapeGrid}>
          {shapeOptions.map((option) => (
            <button
              type="button"
              key={option.id}
              className={selectedShape === option.id ? classes.selectedShape : ""}
              onClick={() => chooseShape(option.id)}
              aria-pressed={selectedShape === option.id}
            >
              {option.label}
            </button>
          ))}
        </div>

        {selectedShape === "circle" || selectedShape === "ellipse" || selectedShape === "inset" ? (
          <label className={classes.sizeControl}>
            {selectedShape === "inset" ? "Shape size" : "Radius"}: {size}%
            <input
              type="range"
              min={selectedShape === "inset" ? "20" : "10"}
              max={selectedShape === "inset" ? "100" : "50"}
              value={size}
              onChange={(event) => setSize(Number(event.target.value))}
            />
          </label>
        ) : (
          <div className={classes.pointsEditor}>
            <div className={classes.pointsHeader}>
              <h2>Polygon points</h2>
              <button type="button" onClick={addPoint} disabled={points.length >= 20}>
                Add point
              </button>
            </div>
            <p className={classes.helpText}>
              Adjust each point as a percentage of the preview dimensions.
            </p>
            <div className={classes.pointsList}>
              {points.map((point, index) => (
                <div className={classes.pointRow} key={index}>
                  <span className={classes.pointNumber}>Point {index + 1}</span>
                  <label>
                    X
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={point.x}
                      aria-label={`Point ${index + 1} x coordinate`}
                      onChange={(event) => updatePoint(index, "x", event.target.value)}
                    />
                  </label>
                  <label>
                    Y
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={point.y}
                      aria-label={`Point ${index + 1} y coordinate`}
                      onChange={(event) => updatePoint(index, "y", event.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className={classes.removePoint}
                    onClick={() => removePoint(index)}
                    disabled={points.length <= 3}
                    aria-label={`Remove point ${index + 1}`}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      <section className={classes.previewSection} aria-labelledby="clip-preview-heading">
        <h2 id="clip-preview-heading">Live preview</h2>
        <div className={classes.previewCanvas}>
          <div
            className={classes.previewShape}
            style={{ clipPath, WebkitClipPath: clipPath }}
            role="img"
            aria-label={`Preview of ${selectedShape} clip path`}
          >
            <span>Fantaz</span>
          </div>
        </div>
        <div className={classes.output}>
          <div className={classes.outputHeader}>
            <h2>CSS output</h2>
            <button type="button" onClick={copyCss}>Copy CSS</button>
          </div>
          <pre>{snippet}</pre>
          <p aria-live="polite">{copyMessage}</p>
        </div>
      </section>
    </div>
  );
}
