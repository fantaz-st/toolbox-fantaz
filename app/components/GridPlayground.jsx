"use client";

import { useState } from "react";
import classes from "./Playground.module.css";

const justifications = ["stretch", "start", "center", "end"];
const alignments = ["stretch", "start", "center", "end"];
const autoFlows = ["row", "column", "row dense", "column dense"];

function PropertyChoice({ label, name, value, options, onChange }) {
  return (
    <fieldset className={classes.controlBlock}>
      <legend className={classes.controlLabel}>{label}</legend>
      <div className={classes.radioGroup}>
        {options.map((option) => (
          <label key={option} className={classes.radioOption}>
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function Stepper({ label, value, min, max, onInc, onDec }) {
  return (
    <div className={classes.controlBlock}>
      <div className={classes.controlLabel}>{label}</div>
      <div className={classes.stepperContainer}>
        <button
          type="button"
          className={classes.stepperBtn}
          onClick={onDec}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <span className={classes.childCount} aria-live="polite">
          {value}
        </span>
        <button
          type="button"
          className={classes.stepperBtn}
          onClick={onInc}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
      </div>
    </div>
  );
}

export default function GridPlayground() {
  const [columns, setColumns] = useState(3);
  const [rows, setRows] = useState(2);
  const [itemCount, setItemCount] = useState(6);
  const [gap, setGap] = useState(12);
  const [justifyItems, setJustifyItems] = useState("stretch");
  const [alignItems, setAlignItems] = useState("stretch");
  const [autoFlow, setAutoFlow] = useState("row");
  const [copyMessage, setCopyMessage] = useState("");

  const gridStyles = {
    display: "grid",
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    gridTemplateRows: `repeat(${rows}, minmax(4rem, auto))`,
    gap: `${gap}px`,
    justifyItems,
    alignItems,
    gridAutoFlow: autoFlow,
  };

  const cssSnippet = `display: grid;
grid-template-columns: repeat(${columns}, minmax(0, 1fr));
grid-template-rows: repeat(${rows}, minmax(4rem, auto));
gap: ${gap}px;
justify-items: ${justifyItems};
align-items: ${alignItems};
grid-auto-flow: ${autoFlow};`;

  async function copyCss() {
    try {
      await navigator.clipboard.writeText(cssSnippet);
      setCopyMessage("CSS copied to clipboard.");
    } catch {
      setCopyMessage("Clipboard access failed. Select and copy the CSS above.");
    }
  }

  return (
    <div className={classes.root}>
      <div className={`${classes.controlsGrid} ${classes.gridControlsGrid}`}>
        <PropertyChoice
          label="justify-items"
          name="justifyItems"
          value={justifyItems}
          options={justifications}
          onChange={setJustifyItems}
        />
        <PropertyChoice
          label="align-items"
          name="gridAlignItems"
          value={alignItems}
          options={alignments}
          onChange={setAlignItems}
        />
        <PropertyChoice
          label="grid-auto-flow"
          name="gridAutoFlow"
          value={autoFlow}
          options={autoFlows}
          onChange={setAutoFlow}
        />

        <div className={classes.childControls}>
          <Stepper
            label="columns"
            value={columns}
            min={1}
            max={6}
            onInc={() => setColumns((value) => Math.min(6, value + 1))}
            onDec={() => setColumns((value) => Math.max(1, value - 1))}
          />
          <Stepper
            label="rows"
            value={rows}
            min={1}
            max={6}
            onInc={() => setRows((value) => Math.min(6, value + 1))}
            onDec={() => setRows((value) => Math.max(1, value - 1))}
          />
          <Stepper
            label="items"
            value={itemCount}
            min={1}
            max={24}
            onInc={() => setItemCount((value) => Math.min(24, value + 1))}
            onDec={() => setItemCount((value) => Math.max(1, value - 1))}
          />
          <Stepper
            label="gap (px)"
            value={gap}
            min={0}
            max={48}
            onInc={() => setGap((value) => Math.min(48, value + 4))}
            onDec={() => setGap((value) => Math.max(0, value - 4))}
          />
        </div>
      </div>

      <div className={classes.displayRow}>
        <div className={classes.preview} style={gridStyles} aria-label="CSS Grid preview">
          {Array.from({ length: itemCount }, (_, index) => (
            <div key={index} className={classes.childBox}>
              {index + 1}
            </div>
          ))}
        </div>

        <section className={classes.cssOutputContainer} aria-labelledby="grid-css-output-heading">
          <h2 id="grid-css-output-heading">CSS output</h2>
          <pre className={classes.cssOutput}>{cssSnippet}</pre>
          <button type="button" className={classes.copyBtn} onClick={copyCss}>
            Copy CSS
          </button>
          <p className={classes.copyMessage} aria-live="polite">
            {copyMessage}
          </p>
        </section>
      </div>
    </div>
  );
}
