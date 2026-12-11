"use client";

import { useState } from "react";
import classes from "./Playground.module.css";

const directions = ["row", "row-reverse", "column", "column-reverse"];
const wraps = ["nowrap", "wrap", "wrap-reverse"];
const justifies = [
  "flex-start",
  "center",
  "flex-end",
  "space-between",
  "space-around",
  "space-evenly",
];
const aligns = ["stretch", "flex-start", "center", "flex-end", "baseline"];
const alignContents = [
  "stretch",
  "flex-start",
  "center",
  "flex-end",
  "space-between",
  "space-around",
  "space-evenly",
];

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
        <button type="button" className={classes.stepperBtn} onClick={onDec} disabled={value <= min} aria-label={`Decrease ${label}`}>
          −
        </button>
        <span className={classes.childCount} aria-live="polite">
          {value}
        </span>
        <button type="button" className={classes.stepperBtn} onClick={onInc} disabled={value >= max} aria-label={`Increase ${label}`}>
          +
        </button>
      </div>
    </div>
  );
}

export default function FlexboxPlayground() {
  const [flexDirection, setFlexDirection] = useState("row");
  const [flexWrap, setFlexWrap] = useState("nowrap");
  const [justifyContent, setJustifyContent] = useState("flex-start");
  const [alignItems, setAlignItems] = useState("stretch");
  const [alignContent, setAlignContent] = useState("stretch");
  const [childCount, setChildCount] = useState(4);
  const [childWidth, setChildWidth] = useState(4);
  const [childHeight, setChildHeight] = useState(4);
  const [copyMessage, setCopyMessage] = useState("");

  const containerStyles = {
    display: "flex",
    flexDirection,
    flexWrap,
    justifyContent,
    alignItems,
    alignContent,
    gap: "0.5rem",
  };

  const cssSnippet = `display: flex;
flex-direction: ${flexDirection};
flex-wrap: ${flexWrap};
justify-content: ${justifyContent};
align-items: ${alignItems};
align-content: ${alignContent};
gap: 0.5rem;`;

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
      <div className={classes.controlsGrid}>
        <PropertyChoice label="flex-direction" name="flexDirection" value={flexDirection} options={directions} onChange={setFlexDirection} />
        <PropertyChoice label="flex-wrap" name="flexWrap" value={flexWrap} options={wraps} onChange={setFlexWrap} />
        <PropertyChoice label="justify-content" name="justifyContent" value={justifyContent} options={justifies} onChange={setJustifyContent} />
        <PropertyChoice label="align-items" name="alignItems" value={alignItems} options={aligns} onChange={setAlignItems} />
        <PropertyChoice label="align-content" name="alignContent" value={alignContent} options={alignContents} onChange={setAlignContent} />

        <div className={classes.childControls}>
          <Stepper label="children" value={childCount} min={1} max={20} onInc={() => setChildCount((value) => Math.min(20, value + 1))} onDec={() => setChildCount((value) => Math.max(1, value - 1))} />
          <Stepper label="child width (rem)" value={childWidth} min={4} max={20} onInc={() => setChildWidth((value) => Math.min(20, value + 1))} onDec={() => setChildWidth((value) => Math.max(4, value - 1))} />
          <Stepper label="child height (rem)" value={childHeight} min={4} max={20} onInc={() => setChildHeight((value) => Math.min(20, value + 1))} onDec={() => setChildHeight((value) => Math.max(4, value - 1))} />
        </div>
      </div>

      <div className={classes.displayRow}>
        <div className={classes.preview} style={containerStyles} aria-label="Flexbox preview">
          {Array.from({ length: childCount }, (_, index) => (
            <div
              key={index}
              className={classes.childBox}
              style={{ width: `${childWidth}rem`, height: `${childHeight}rem` }}
            >
              {index + 1}
            </div>
          ))}
        </div>

        <section className={classes.cssOutputContainer} aria-labelledby="css-output-heading">
          <h2 id="css-output-heading">CSS output</h2>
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
