"use client";

import { useMemo, useRef, useState } from "react";
import { buildGradientCss } from "../../lib/css-generators.js";
import classes from "./GradientGenerator.module.css";

const presets = [
  {
    name: "Sunset",
    angle: 135,
    stops: [
      { color: "#f97316", position: 0 },
      { color: "#ec4899", position: 52 },
      { color: "#7c3aed", position: 100 },
    ],
  },
  {
    name: "Ocean",
    angle: 120,
    stops: [
      { color: "#06b6d4", position: 0 },
      { color: "#2563eb", position: 55 },
      { color: "#312e81", position: 100 },
    ],
  },
  {
    name: "Lime",
    angle: 90,
    stops: [
      { color: "#bef264", position: 0 },
      { color: "#22c55e", position: 100 },
    ],
  },
];

export default function GradientGenerator() {
  const [type, setType] = useState("linear");
  const [angle, setAngle] = useState(135);
  const [radialPosition, setRadialPosition] = useState("center");
  const [stops, setStops] = useState([
    { id: 1, color: "#7c3aed", position: 0 },
    { id: 2, color: "#ec4899", position: 50 },
    { id: 3, color: "#f97316", position: 100 },
  ]);
  const [copyMessage, setCopyMessage] = useState("");
  const nextId = useRef(4);

  const gradient = useMemo(
    () => buildGradientCss({ type, angle, radialPosition, stops }),
    [angle, radialPosition, stops, type],
  );
  const snippet = `background: ${gradient};`;

  function updateStop(id, field, value) {
    setStops((current) =>
      current.map((stop) => (stop.id === id ? { ...stop, [field]: value } : stop)),
    );
  }

  function addStop() {
    if (stops.length >= 8) return;
    const id = nextId.current++;
    setStops((current) => {
      if (current.length >= 8) return current;
      const insertAt = current.length - 1;
      const previousPosition = current[Math.max(0, insertAt - 1)].position;
      const nextPosition = current[insertAt].position;
      const position = Math.round((previousPosition + nextPosition) / 2);
      return [
        ...current.slice(0, insertAt),
        { id, color: "#8b5cf6", position },
        ...current.slice(insertAt),
      ];
    });
  }

  function applyPreset(preset) {
    setStops(preset.stops.map((stop) => ({ ...stop, id: nextId.current++ })));
    setAngle(preset.angle);
    setType("linear");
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
      <section className={classes.controls} aria-label="Gradient settings">
        <div className={classes.controlRow}>
          <label>
            Gradient type
            <select value={type} onChange={(event) => setType(event.target.value)}>
              <option value="linear">Linear</option>
              <option value="radial">Radial</option>
              <option value="conic">Conic</option>
            </select>
          </label>
          {type !== "radial" ? (
            <label>
              {type === "linear" ? "Angle" : "Starting angle"}: {angle}°
              <input
                type="range"
                min="0"
                max="360"
                value={angle}
                onChange={(event) => setAngle(Number(event.target.value))}
              />
            </label>
          ) : (
            <label>
              Radial origin
              <select
                value={radialPosition}
                onChange={(event) => setRadialPosition(event.target.value)}
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="right">Right</option>
                <option value="bottom">Bottom</option>
                <option value="left">Left</option>
              </select>
            </label>
          )}
        </div>

        <div className={classes.presetRow} aria-label="Gradient presets">
          {presets.map((preset) => (
            <button type="button" key={preset.name} onClick={() => applyPreset(preset)}>
              {preset.name}
            </button>
          ))}
        </div>

        <div className={classes.stopsHeader}>
          <h2>Color stops</h2>
          <button type="button" onClick={addStop} disabled={stops.length >= 8}>
            Add stop
          </button>
        </div>
        <div className={classes.stops}>
          {stops.map((stop, index) => (
            <div className={classes.stop} key={stop.id}>
              <label>
                Stop {index + 1} color
                <input
                  type="color"
                  value={stop.color}
                  onChange={(event) => updateStop(stop.id, "color", event.target.value)}
                />
              </label>
              <label>
                Position (%)
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={stop.position}
                  onChange={(event) =>
                    updateStop(
                      stop.id,
                      "position",
                      Math.min(100, Math.max(0, Number(event.target.value))),
                    )
                  }
                />
              </label>
              <button
                type="button"
                className={classes.removeStop}
                onClick={() => setStops((current) => current.filter((item) => item.id !== stop.id))}
                disabled={stops.length <= 2}
                aria-label={`Remove color stop ${index + 1}`}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </section>

      <div
        className={classes.preview}
        style={{ background: gradient }}
        role="img"
        aria-label={`${type} gradient preview`}
      />

      <section className={classes.output} aria-labelledby="gradient-output-heading">
        <div className={classes.outputHeader}>
          <h2 id="gradient-output-heading">CSS output</h2>
          <button type="button" onClick={copyCss}>Copy CSS</button>
        </div>
        <pre>{snippet}</pre>
        <p aria-live="polite">{copyMessage}</p>
      </section>
    </div>
  );
}
